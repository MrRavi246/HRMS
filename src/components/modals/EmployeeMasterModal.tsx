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
  Crop,
  Key,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  EmployeeMasterData,
  MasterEducationItem,
  MasterCertificationItem,
  MasterPreviousJobItem,
} from '../../types/hrms';
import { employeeMasterService, BackendEmployee, employeeService, resolveAvatarUrl, getEffectiveAvatar } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import { AvatarCropModal } from './AvatarCropModal';
import { getDiffPayload } from '../../utils/partialUpdate';

export interface EmployeeMasterModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  employeeIdOrCode?: string;
  initialEmployee?: BackendEmployee | null;
  onSaved?: (updatedMaster: EmployeeMasterData) => void;
  isHrView?: boolean;
  embedded?: boolean;
}

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
];

const SECTIONS = [
  { id: 'identity', label: '1. Identity & Basic', shortLabel: 'Identity & basic', icon: User },
  { id: 'address', label: '2. Contact & Address', shortLabel: 'Contact & address', icon: MapPin },
  { id: 'emergency', label: '3. Emergency Contact', shortLabel: 'Emergency contact', icon: PhoneCall },
  { id: 'employment', label: '4. Employment Info', shortLabel: 'Employment', icon: Briefcase },
  { id: 'hierarchy', label: '5. Org Hierarchy', shortLabel: 'Org hierarchy', icon: GitFork },
  { id: 'recruitment', label: '6. Recruitment & Docs', shortLabel: 'Recruitment & documents', icon: UserPlus },
  { id: 'education', label: '7. Education & Certs', shortLabel: 'Education & certs', icon: GraduationCap },
  { id: 'experience', label: '8. Previous Experience', shortLabel: 'Previous experience', icon: Building2 },
  { id: 'security', label: '9. Security & Password', shortLabel: 'Security & password', icon: Key },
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
  isOpen = false,
  onClose = () => {},
  employeeIdOrCode,
  initialEmployee,
  onSaved,
  isHrView = false,
  embedded = false,
}) => {
  const { currentUser, changePassword, updateCurrentUserData, showToast } = useHRMS();
  const effectiveIsOpen = embedded ? true : isOpen;

  const [activeSection, setActiveSection] = useState<string>('identity');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [employeeHeader, setEmployeeHeader] = useState<any>(initialEmployee || null);
  const [showCropModal, setShowCropModal] = useState<boolean>(false);
  const [cropImageSrc, setCropImageSrc] = useState<string>('');
  const [showAvatarPicker, setShowAvatarPicker] = useState<boolean>(false);
  const [uploadSuccess, setUploadSuccess] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Security & Password Form State
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [formData, setFormData] = useState<EmployeeMasterData>({
    avatar: initialEmployee?.avatar || (initialEmployee as any)?.user?.avatar || currentUser?.avatar || '',
    firstName: (initialEmployee as any)?.firstName || initialEmployee?.name?.split(' ')[0] || currentUser?.name?.split(' ')[0] || '',
    middleName: '',
    lastName: (initialEmployee as any)?.lastName || (initialEmployee?.name ? initialEmployee.name.split(' ').slice(1).join(' ') : '') || '',
    fullName: initialEmployee?.name || currentUser?.name || '',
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
  const [originalSnapshot, setOriginalSnapshot] = useState<any>(null);

  // Sync initialEmployee changes or populate from currentUser if viewing own profile
  useEffect(() => {
    if (initialEmployee) {
      setEmployeeHeader(initialEmployee);
      if (initialEmployee.avatar) {
        setFormData((prev) => ({ ...prev, avatar: prev.avatar || initialEmployee.avatar }));
      }
    } else if (currentUser && (targetIdentifier === 'me' || targetIdentifier === currentUser.employeeCode || targetIdentifier === currentUser.id)) {
      setEmployeeHeader((prev: any) => prev || {
        id: currentUser.id,
        employee_code: currentUser.employeeCode,
        name: currentUser.name,
        email: currentUser.email,
        avatar: currentUser.avatar,
        department: currentUser.department,
        designation: currentUser.designation,
        branch: currentUser.branch,
        role: currentUser.role,
      });
      setFormData((prev) => ({
        ...prev,
        avatar: prev.avatar || currentUser.avatar || '',
        fullName: prev.fullName || currentUser.name || '',
        personalEmail: prev.personalEmail || currentUser.email || '',
        personalMobile: prev.personalMobile || currentUser.phone || '',
      }));
    }
  }, [initialEmployee, currentUser, targetIdentifier]);

  // Load master details from API
  useEffect(() => {
    if (!effectiveIsOpen) return;
    setIsLoading(true);
    setErrorMessage(null);
    setSaveSuccess(false);

    employeeMasterService
      .getMaster(targetIdentifier)
      .then((res) => {
        if (res.success && res.data) {
          const serverAvatar = (res.data.master && (res.data.master as any).avatar) || (res.data.employee && res.data.employee.avatar);
          const faceUrl = (res.data.master && (res.data.master as any).facePhotoUrl) || (res.data.employee && (res.data.employee as any).facePhotoUrl);
          const effective = getEffectiveAvatar(serverAvatar || currentUser?.avatar || '', faceUrl || (currentUser as any)?.facePhotoUrl);
          const resolvedAvatar = resolveAvatarUrl(effective);

          if (res.data.employee) {
            setEmployeeHeader({
              ...res.data.employee,
              avatar: resolvedAvatar || res.data.employee.avatar,
            });
          }
          if (res.data.master) {
            const m = res.data.master;
            const normalizedMaster: any = {
              ...m,
              avatar: resolvedAvatar || (m as any).avatar || '',
              dateOfBirth: m.dateOfBirth ? m.dateOfBirth.split('T')[0] : '',
              passportExpiryDate: m.passportExpiryDate ? m.passportExpiryDate.split('T')[0] : '',
              marriageDate: (m as any).marriageDate ? (m as any).marriageDate.split('T')[0] : '',
              marriageAnniversaryDate: (m as any).marriageAnniversaryDate ? (m as any).marriageAnniversaryDate.split('T')[0] : '',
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
            };
            setFormData((prev) => ({
              ...prev,
              ...normalizedMaster,
              avatar: resolvedAvatar || prev.avatar || (m as any).avatar || '',
            }));
            setOriginalSnapshot(normalizedMaster);
          }
        }
      })
      .catch((err) => {
        console.warn('Could not fetch master, using local state:', err);
      })
      .finally(() => setIsLoading(false));
  }, [effectiveIsOpen, targetIdentifier]);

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

  const handleOpenCropperForCurrentAvatar = () => {
    const currentSrc = formData.avatar || employeeHeader?.avatar || currentUser?.avatar || AVATAR_PRESETS[0];
    setCropImageSrc(resolveAvatarUrl(currentSrc));
    setShowCropModal(true);
  };

  const handleSelectPreset = async (presetUrl: string) => {
    setFormData((prev) => ({ ...prev, avatar: presetUrl }));
    setEmployeeHeader((prev: any) => ({ ...prev, avatar: presetUrl }));
    setShowAvatarPicker(false);
    setUploadSuccess(true);
    if (updateCurrentUserData && (targetIdentifier === 'me' || targetIdentifier === currentUser?.employeeCode || targetIdentifier === currentUser?.id)) {
      await updateCurrentUserData({ avatar: presetUrl });
    }
    try {
      await employeeMasterService.updateMaster(targetIdentifier, { avatar: presetUrl });
    } catch (e) {
      console.warn('Auto-save preset to master API:', e);
    }
    setTimeout(() => setUploadSuccess(false), 3000);
  };

  const handleApplyCroppedAvatar = async (croppedDataUrl: string) => {
    setFormData((prev) => ({ ...prev, avatar: croppedDataUrl }));
    setEmployeeHeader((prev: any) => ({ ...prev, avatar: croppedDataUrl }));
    setShowCropModal(false);
    setShowAvatarPicker(false);
    setUploadSuccess(true);
    if (updateCurrentUserData && (targetIdentifier === 'me' || targetIdentifier === currentUser?.employeeCode || targetIdentifier === currentUser?.id)) {
      await updateCurrentUserData({ avatar: croppedDataUrl });
    }
    try {
      await employeeMasterService.updateMaster(targetIdentifier, { avatar: croppedDataUrl });
    } catch (e) {
      console.warn('Auto-save cropped avatar to master API:', e);
    }
    setTimeout(() => setUploadSuccess(false), 3500);
  };

  const handleRemovePhoto = async () => {
    const defaultPic = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
    setFormData((prev) => ({ ...prev, avatar: defaultPic }));
    setEmployeeHeader((prev: any) => ({ ...prev, avatar: defaultPic }));
    if (updateCurrentUserData && (targetIdentifier === 'me' || targetIdentifier === currentUser?.employeeCode || targetIdentifier === currentUser?.id)) {
      await updateCurrentUserData({ avatar: defaultPic });
    }
    try {
      await employeeMasterService.updateMaster(targetIdentifier, { avatar: defaultPic });
    } catch (e) {
      console.warn('Remove photo sync failed:', e);
    }
  };

  // Focus and smoothly navigate to missing KYC compliance field
  const handleGoToField = () => {
    const pendingList = formData.pendingItems || [];
    const firstPending = pendingList.length > 0 ? pendingList[0] : '';

    let targetSection = 'identity';
    let targetElementId = 'field-dateOfBirth';

    const p = firstPending.toLowerCase();
    if (p.includes('date of birth') || p.includes('dob')) {
      targetSection = 'identity';
      targetElementId = 'field-dateOfBirth';
    } else if (p.includes('blood group')) {
      targetSection = 'identity';
      targetElementId = 'field-bloodGroup';
    } else if (p.includes('aadhaar')) {
      targetSection = 'identity';
      targetElementId = 'field-aadhaarNumber';
    } else if (p.includes('pan card') || p.includes('pan number') || p.includes('pan')) {
      targetSection = 'identity';
      targetElementId = 'field-panNumber';
    } else if (p.includes('full name') || p.includes('first name') || p.includes('last name')) {
      targetSection = 'identity';
      targetElementId = 'field-firstName';
    } else if (p.includes('gender')) {
      targetSection = 'identity';
      targetElementId = 'field-gender';
    } else if (p.includes('marital')) {
      targetSection = 'identity';
      targetElementId = 'field-maritalStatus';
    } else if (p.includes('marriage')) {
      targetSection = 'identity';
      targetElementId = 'field-marriageDate';
    } else if (p.includes('mobile') || p.includes('phone')) {
      targetSection = 'identity';
      targetElementId = 'field-personalMobile';
    } else if (p.includes('email')) {
      targetSection = 'identity';
      targetElementId = 'field-personalEmail';
    } else if (p.includes('address') || p.includes('residential')) {
      targetSection = 'address';
      targetElementId = 'field-currentAddressLine1';
    } else if (p.includes('emergency')) {
      targetSection = 'emergency';
      targetElementId = 'field-emergencyContact1Name';
    } else if (p.includes('employment') || p.includes('probation') || p.includes('weekly off')) {
      targetSection = 'employment';
      targetElementId = 'field-employmentType';
    } else if (p.includes('hierarchy') || p.includes('company') || p.includes('department head')) {
      targetSection = 'hierarchy';
      targetElementId = 'field-companyName';
    } else if (p.includes('recruitment') || p.includes('document')) {
      targetSection = 'recruitment';
      targetElementId = 'field-recruitmentSource';
    } else if (p.includes('education') || p.includes('qualification')) {
      targetSection = 'education';
      targetElementId = 'field-education-section';
    }

    // Default to missing field if on identity
    if (targetSection === 'identity') {
      if (!formData.dateOfBirth) {
        targetElementId = 'field-dateOfBirth';
      } else if (!formData.bloodGroup) {
        targetElementId = 'field-bloodGroup';
      } else if (!formData.aadhaarNumber) {
        targetElementId = 'field-aadhaarNumber';
      } else if (!formData.panNumber) {
        targetElementId = 'field-panNumber';
      }
    }

    setActiveSection(targetSection);

    setTimeout(() => {
      const el = document.getElementById(targetElementId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if ('focus' in el && typeof (el as any).focus === 'function') {
          (el as any).focus();
        }
        el.classList.add('ring-4', 'ring-amber-400', 'border-amber-500', 'transition-all', 'duration-300');
        setTimeout(() => {
          el.classList.remove('ring-4', 'ring-amber-400', 'border-amber-500');
        }, 2500);
      }
    }, 120);
  };

  const handleChangePassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPasswordError(null);

    if (!passwordForm.currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }

    if (!passwordForm.newPassword || passwordForm.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters long.');
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation password do not match.');
      return;
    }

    if (passwordForm.currentPassword === passwordForm.newPassword) {
      setPasswordError('New password cannot be identical to your current password.');
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await changePassword(passwordForm.currentPassword, passwordForm.newPassword);
      if (res.success) {
        setPasswordSuccess(true);
        setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        showToast('✓ Password updated successfully.');
      } else {
        setPasswordError(res.message || 'Failed to update password.');
      }
    } catch (err: any) {
      setPasswordError(err.message || 'An error occurred while updating your password.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (!effectiveIsOpen) return null;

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
      if (formData.maritalStatus === 'Married' && formData.marriageDate) {
        const mDate = new Date(formData.marriageDate);
        if (isNaN(mDate.getTime())) {
          setErrorMessage('Invalid marriage date');
          setIsSaving(false);
          return;
        }
        if (mDate.getTime() > Date.now()) {
          setErrorMessage('Marriage date cannot be in the future');
          setIsSaving(false);
          return;
        }
        if (formData.dateOfBirth) {
          const bDate = new Date(formData.dateOfBirth);
          if (!isNaN(bDate.getTime()) && mDate.getTime() <= bDate.getTime()) {
            setErrorMessage('Marriage date must be after the date of birth');
            setIsSaving(false);
            return;
          }
        }
      }

      const currentValues: any = {
        ...formData,
        avatar: formData.avatar,
      };

      if (formData.maritalStatus !== 'Married') {
        delete currentValues.marriageDate;
        delete currentValues.marriageAnniversaryDate;
      }

      // Compute diff payload against original database snapshot: only modified fields sent to API
      const diffPayload = originalSnapshot
        ? getDiffPayload(currentValues, originalSnapshot)
        : currentValues;

      // If no fields were modified, perform clean no-op without unnecessary DB write
      if (Object.keys(diffPayload).length === 0) {
        setIsSaving(false);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
        if (advanceSection) {
          const currentIndex = SECTIONS.findIndex((s) => s.id === activeSection);
          if (currentIndex < SECTIONS.length - 1) {
            setActiveSection(SECTIONS[currentIndex + 1].id);
          }
        }
        return;
      }

      const res = await employeeMasterService.updateMaster(targetIdentifier, diffPayload);
      if (res.success && res.data) {
        setOriginalSnapshot((prev: any) => ({
          ...prev,
          ...diffPayload,
          ...res.data,
        }));
        const savedAvatar = formData.avatar || (res.data as any).avatar;
        if (updateCurrentUserData && (targetIdentifier === 'me' || targetIdentifier === currentUser?.employeeCode || targetIdentifier === currentUser?.id)) {
          await updateCurrentUserData({
            ...(savedAvatar ? { avatar: savedAvatar } : {}),
            ...(formData.fullName ? { name: formData.fullName } : {}),
            ...(formData.personalMobile ? { phone: formData.personalMobile } : {}),
            ...(formData.currentAddressLine1 ? { address: `${formData.currentAddressLine1}, ${formData.currentCity}` } : {}),
          });
        }
        setFormData((prev) => ({
          ...prev,
          ...res.data,
          avatar: savedAvatar || prev.avatar,
          completionPercentage: res.data.completionPercentage,
          pendingItems: res.data.pendingItems,
          verificationStatus: res.data.verificationStatus,
        }));
        setSaveSuccess(true);
        if (onSaved) onSaved({ ...res.data, avatar: savedAvatar });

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

  const renderNavColumn = (className: string) => (
    <div className={className}>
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
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[8px] text-xs font-medium transition-all text-left cursor-pointer ${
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
              ) : sec.id === 'security' ? (
                <Key className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  const heroBannerContent = (
    <div className="p-5 sm:p-6 rounded-2xl bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      {/* Left: Avatar & Identity Details */}
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5 min-w-0">
        {/* Avatar with Camera badge & Direct Click to Arrange */}
        <div className="relative group shrink-0">
          <div
            onClick={handleOpenCropperForCurrentAvatar}
            className="w-20 h-20 rounded-full overflow-hidden shadow-md ring-2 ring-slate-200 dark:ring-zinc-800 ring-offset-[3px] ring-offset-white dark:ring-offset-zinc-700 bg-slate-200 dark:bg-zinc-800 cursor-pointer relative"
            title="Click to reposition & arrange your photo"
          >
            <div className="w-full h-full bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-bold text-lg flex items-center justify-center select-none uppercase">
              {getInitials(formData.fullName || employeeHeader?.name || currentUser?.name || 'User')}
            </div>
            {resolveAvatarUrl(getEffectiveAvatar(formData.avatar || employeeHeader?.avatar || currentUser?.avatar, (employeeHeader as any)?.facePhotoUrl || (currentUser as any)?.facePhotoUrl)) ? (
              <img
                src={resolveAvatarUrl(getEffectiveAvatar(formData.avatar || employeeHeader?.avatar || currentUser?.avatar, (employeeHeader as any)?.facePhotoUrl || (currentUser as any)?.facePhotoUrl))}
                alt={formData.fullName || employeeHeader?.name || currentUser?.name || 'User'}
                className="absolute inset-0 block w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = 'none';
                }}
              />
            ) : null}

            {/* Hover overlay hint */}
            <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white gap-0.5 pointer-events-none rounded-full">
              <Crop className="w-4 h-4" />
              <span className="text-[10px] font-bold tracking-tight">Arrange</span>
            </div>
          </div>

          {/* Camera upload badge */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#0A4D80] hover:bg-[#083D66] text-white border-2 border-white dark:border-[#1A1C22] shadow-sm flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
            title="Upload new image from device"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 text-center sm:text-left min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <h2 className="text-lg font-bold text-[#18191E] dark:text-white truncate">
              {formData.fullName || employeeHeader?.name || currentUser?.name || 'Employee Profile'}
            </h2>
            <span className="text-xs font-mono font-bold bg-white dark:bg-[#121316] px-2 py-0.5 rounded border border-[#E5E3DC] dark:border-[#282A33] text-[#4F525B] dark:text-zinc-300">
              #{employeeCode}
            </span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-[#18191E] text-white dark:bg-zinc-700">
              {employeeHeader?.role?.name || employeeHeader?.role || currentUser?.role || 'EMPLOYEE'}
            </span>
          </div>

          <p className="text-xs font-semibold text-[#575962] dark:text-zinc-400 mt-1">
            {employeeDesignation} • {employeeDepartment}
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mt-1.5 text-[11px] text-[#6E7079] dark:text-zinc-400">
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[#8A8C94]" />
              {employeeHeader?.branch || currentUser?.branch || 'Head Office'}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#8A8C94]" />
              {employeeHeader?.shift || currentUser?.shift || 'General Shift'}
            </span>
          </div>

          {/* Action Buttons for Avatar (Screenshot 1 matching) */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-3.5">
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
              className="h-8 px-3 bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] text-[#18191E] dark:text-zinc-200 border border-[#E5E3DC] dark:border-[#282A33] rounded-[8px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
            >
              <Upload className="w-3.5 h-3.5 text-[#0A4D80]" />
              <span>Upload Picture</span>
            </button>

            <button
              type="button"
              onClick={handleOpenCropperForCurrentAvatar}
              className="h-8 px-3 bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] text-[#0A4D80] dark:text-sky-400 border border-[#0A4D80]/30 dark:border-sky-500/30 rounded-[8px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
            >
              <Crop className="w-3.5 h-3.5" />
              <span>Arrange / Crop</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAvatarPicker(!showAvatarPicker)}
              className="h-8 px-2.5 text-[#6E7079] hover:text-[#18191E] dark:hover:text-white text-xs font-semibold rounded-[8px] hover:bg-[#ECEAE2] dark:hover:bg-zinc-800 transition-colors cursor-pointer flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Choose Preset</span>
            </button>

            {(formData.avatar || employeeHeader?.avatar) && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="h-8 px-2.5 rounded-[8px] border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                title="Remove custom profile photo"
              >
                Remove
              </button>
            )}

            {uploadSuccess && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-[6px] animate-in fade-in">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Cropped & Arranged
              </span>
            )}
          </div>

          {/* AVATAR GALLERY DRAWER */}
          {showAvatarPicker && (
            <div className="p-3 mt-3 bg-white dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33] rounded-[10px] animate-in fade-in duration-150 max-w-md">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] font-bold text-[#6E7079] dark:text-zinc-400">Select an avatar preset:</p>
                <button
                  type="button"
                  onClick={() => setShowAvatarPicker(false)}
                  className="text-[11px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {AVATAR_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className="w-12 h-12 rounded-full overflow-hidden border-2 border-transparent hover:border-[#0A4D80] hover:scale-105 transition-all shrink-0 cursor-pointer shadow-xs"
                  >
                    <img src={preset} alt={`Preset ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Metrics & Primary Action */}
      <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-4 shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#E5E3DC] dark:border-[#282A33]">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full ${
              formData.verificationStatus === 'verified'
                ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800'
                : 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-current" />
            {formData.verificationStatus === 'verified' ? 'KYC Verified' : 'Pending Verification'}
          </span>

          <div className="text-right">
            <span className="text-[10px] text-slate-500 dark:text-zinc-400 block font-medium">Dossier Completion</span>
            <span className="text-xs font-bold font-mono text-slate-800 dark:text-zinc-100">{completionPct}% Completed</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {isHrView && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleVerifyDossier('verified')}
                disabled={isSaving}
                className="h-10 px-3.5 rounded-[8px] bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                onClick={() => handleVerifyDossier('rejected')}
                disabled={isSaving}
                className="h-10 px-3 rounded-[8px] border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium text-xs transition-colors cursor-pointer"
              >
                <span>Correction</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={isSaving}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#12141A] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-100 text-white dark:text-[#12141A] transition-colors disabled:opacity-50 flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving Changes...' : 'Save Master Dossier'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  const dossierInner = (
    <>
      {renderNavColumn(
        embedded
          ? 'w-full md:w-[270px] border-b md:border-b-0 md:border-r border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-[#111215] p-5 flex flex-col gap-5 shrink-0 overflow-y-auto'
          : 'w-full md:w-[250px] border-b md:border-b-0 md:border-r border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-[#111215] p-5 flex flex-col gap-5 shrink-0 overflow-y-auto'
      )}

      {/* RIGHT CONTENT PANEL (SCROLLABLE) */}
      <div className="flex-1 p-6 md:p-8 overflow-y-auto min-h-0 bg-white dark:bg-[#15171C] space-y-6 flex flex-col justify-between">
        <div>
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
              onClick={handleGoToField}
              className="text-xs font-semibold text-amber-800 dark:text-amber-300 underline shrink-0 ml-2 cursor-pointer hover:text-amber-950 dark:hover:text-amber-100"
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

                  {/* Profile Photo Upload / Edit Card (Screenshot 1 rich editing) */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33] flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5 shadow-2xs">
                    {/* Avatar with Camera Overlay & Direct Click to Arrange */}
                    <div className="relative group shrink-0">
                      <div
                        onClick={handleOpenCropperForCurrentAvatar}
                        className="w-20 h-20 rounded-full overflow-hidden shadow-md ring-2 ring-slate-200 dark:ring-zinc-800 ring-offset-[3px] ring-offset-white dark:ring-offset-zinc-700 bg-slate-200 dark:bg-zinc-800 cursor-pointer relative"
                        title="Click to reposition & arrange your photo"
                      >
                        <div className="w-full h-full bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-bold text-lg flex items-center justify-center select-none uppercase">
                          {getInitials(formData.fullName || employeeHeader?.name || currentUser?.name || 'User')}
                        </div>
                        {formData.avatar || employeeHeader?.avatar || currentUser?.avatar ? (
                          <img
                            src={resolveAvatarUrl(formData.avatar || employeeHeader?.avatar || currentUser?.avatar)}
                            alt="Profile"
                            className="absolute inset-0 block w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                            onError={(e) => {
                              (e.currentTarget as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : null}

                        {/* Hover overlay hint */}
                        <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white gap-0.5 pointer-events-none rounded-full">
                          <Crop className="w-4 h-4" />
                          <span className="text-[10px] font-bold tracking-tight">Arrange</span>
                        </div>
                      </div>

                      {/* Camera upload badge */}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#0A4D80] hover:bg-[#083D66] text-white border-2 border-white dark:border-[#1A1C22] shadow-sm flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                        title="Upload new image from device"
                      >
                        <Camera className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex-1 text-center sm:text-left min-w-0">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <h4 className="text-sm font-bold text-[#18191E] dark:text-white truncate">
                          {formData.fullName || employeeHeader?.name || 'Profile Photo'}
                        </h4>
                        <span className="text-[10px] font-mono font-bold bg-white dark:bg-[#121316] px-1.5 py-0.5 rounded border border-[#E5E3DC] dark:border-[#282A33] text-[#4F525B] dark:text-zinc-300">
                          #{employeeCode}
                        </span>
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-[#18191E] text-white dark:bg-zinc-700">
                          {employeeHeader?.role?.name || employeeHeader?.role || 'EMPLOYEE'}
                        </span>
                      </div>

                      <p className="text-xs text-[#71717A] dark:text-zinc-400 mt-1">
                        High-resolution identity portrait for ID card, face attendance, and official HR dossier.
                      </p>

                      {/* Action Buttons for Avatar */}
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-3">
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
                          className="h-8 px-3 bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] text-[#18191E] dark:text-zinc-200 border border-[#E5E3DC] dark:border-[#282A33] rounded-[8px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#0A4D80]" />
                          <span>Upload Picture</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleOpenCropperForCurrentAvatar}
                          className="h-8 px-3 bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] text-[#0A4D80] dark:text-sky-400 border border-[#0A4D80]/30 dark:border-sky-500/30 rounded-[8px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                        >
                          <Crop className="w-3.5 h-3.5" />
                          <span>Arrange / Crop</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowAvatarPicker(!showAvatarPicker)}
                          className="h-8 px-2.5 text-[#6E7079] hover:text-[#18191E] dark:hover:text-white text-xs font-semibold rounded-[8px] hover:bg-[#ECEAE2] dark:hover:bg-zinc-800 transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3 text-amber-500" />
                          <span>Choose Preset</span>
                        </button>

                        {(formData.avatar || employeeHeader?.avatar) && (
                          <button
                            type="button"
                            onClick={handleRemovePhoto}
                            className="h-8 px-2.5 rounded-[8px] border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="Remove profile photo"
                          >
                            Remove
                          </button>
                        )}

                        {uploadSuccess && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2 py-1 rounded-[6px] animate-in fade-in">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Cropped & Arranged
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* AVATAR GALLERY DRAWER */}
                  {showAvatarPicker && (
                    <div className="p-3 bg-white dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33] rounded-[10px] animate-in fade-in duration-150">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-[11px] font-bold text-[#6E7079] dark:text-zinc-400">Select an avatar preset:</p>
                        <button
                          type="button"
                          onClick={() => setShowAvatarPicker(false)}
                          className="text-[11px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
                        >
                          Close
                        </button>
                      </div>
                      <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                        {AVATAR_PRESETS.map((preset, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSelectPreset(preset)}
                            className="w-12 h-12 rounded-full overflow-hidden border-2 border-transparent hover:border-[#0A4D80] hover:scale-105 transition-all shrink-0 cursor-pointer shadow-xs"
                          >
                            <img src={preset} alt={`Preset ${idx + 1}`} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 1. Legal Name Group */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold text-[#12141A] dark:text-white">Legal name</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          First name <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="field-firstName"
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
                          id="field-middleName"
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
                          id="field-lastName"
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
                          id="field-aadhaarNumber"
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
                          id="field-panNumber"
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
                          id="field-drivingLicenseNumber"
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
                          id="field-passportNumber"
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
                          id="field-passportExpiryDate"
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
                          id="field-dateOfBirth"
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
                          id="field-gender"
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
                          id="field-bloodGroup"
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
                          id="field-maritalStatus"
                          value={formData.maritalStatus || 'Married'}
                          onChange={(e) => handleChange('maritalStatus', e.target.value)}
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        >
                          {MARITAL_STATUSES.map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </div>

                      {formData.maritalStatus === 'Married' && (
                        <div>
                          <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                            Marriage date
                          </label>
                          <input
                            id="field-marriageDate"
                            type="date"
                            value={formData.marriageDate ? String(formData.marriageDate).split('T')[0] : (formData.marriageAnniversaryDate ? String(formData.marriageAnniversaryDate).split('T')[0] : '')}
                            max={new Date().toISOString().split('T')[0]}
                            min={formData.dateOfBirth ? String(formData.dateOfBirth).split('T')[0] : undefined}
                            onChange={(e) => {
                              const val = e.target.value;
                              handleChange('marriageDate', val);
                              handleChange('marriageAnniversaryDate', val);
                            }}
                            className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Nationality
                        </label>
                        <input
                          id="field-nationality"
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
                          id="field-personalMobile"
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
                          id="field-personalEmail"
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
                          id="field-currentAddressLine1"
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
                          id="field-emergencyContact1Name"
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

              {/* SECTION 9: SECURITY & PASSWORD */}
              {activeSection === 'security' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="pb-3 border-b border-[#E3E3DF] dark:border-zinc-800">
                    <h3 className="text-base font-semibold text-[#12141A] dark:text-white">
                      Security & password
                    </h3>
                    <p className="text-xs text-[#71717A] dark:text-zinc-400 mt-0.5">
                      Manage your account login credentials, security keys and authentication password.
                    </p>
                  </div>

                  {passwordSuccess ? (
                    <div className="p-4 rounded-[10px] bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <h4 className="font-bold text-emerald-900 dark:text-emerald-200 text-sm">
                            Password Updated Successfully!
                          </h4>
                          <p className="text-emerald-700 dark:text-emerald-300 text-xs mt-0.5">
                            Your account password has been changed. Use this new password for your next login on both the web portal and mobile app.
                          </p>
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setPasswordSuccess(false);
                            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                          }}
                          className="h-8 px-3 rounded-[6px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Change Password Again
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleChangePassword} className="space-y-4 max-w-xl">
                      {passwordError && (
                        <div className="p-3 rounded-[8px] bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2 text-xs font-medium">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{passwordError}</span>
                        </div>
                      )}

                      {/* Current Password */}
                      <div>
                        <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                          Current password <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type={showCurrentPassword ? 'text' : 'password'}
                            value={passwordForm.currentPassword}
                            onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                            placeholder="Enter your current password"
                            className="w-full h-10 px-3 pr-10 text-xs rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* New Password */}
                      <div>
                        <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                          New password <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type={showNewPassword ? 'text' : 'password'}
                            value={passwordForm.newPassword}
                            onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                            placeholder="Min 6 characters with mixed characters"
                            className="w-full h-10 px-3 pr-10 text-xs rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Confirm New Password */}
                      <div>
                        <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                          Confirm new password <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={passwordForm.confirmPassword}
                            onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                            placeholder="Re-type your new password"
                            className="w-full h-10 px-3 pr-10 text-xs rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="submit"
                          disabled={isChangingPassword}
                          className="h-10 px-5 rounded-[8px] bg-[#18191E] dark:bg-white hover:bg-[#2A2B33] dark:hover:bg-zinc-100 disabled:opacity-50 text-white dark:text-[#18191E] text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                        >
                          <Key className="w-3.5 h-3.5" />
                          <span>{isChangingPassword ? 'Updating Password...' : 'Update Password'}</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Embedded page footer actions */}
        {embedded && (
          <div className="pt-6 border-t border-[#E3E3DF] dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {currentSectionIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveSection(SECTIONS[currentSectionIndex - 1].id)}
                  className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 text-[#12141A] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
              )}
              {nextSection && (
                <button
                  type="button"
                  onClick={() => setActiveSection(nextSection.id)}
                  className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 text-[#12141A] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Next: {nextSection.shortLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {isHrView && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleVerifyDossier('verified')}
                    disabled={isSaving}
                    className="h-10 px-3.5 rounded-[8px] bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerifyDossier('rejected')}
                    disabled={isSaving}
                    className="h-10 px-3 rounded-[8px] border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium text-xs transition-colors cursor-pointer"
                  >
                    <span>Correction</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleSave(false)}
                disabled={isSaving}
                className="h-10 px-6 text-xs font-semibold rounded-[8px] bg-[#12141A] dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-100 text-white dark:text-[#12141A] transition-colors disabled:opacity-50 flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving changes...' : 'Save master dossier'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );

  return (
    <>
      {embedded ? (
        <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-200">
          {heroBannerContent}

          <div className="rounded-2xl bg-white dark:bg-[#15171C] border border-[#E3E3DF] dark:border-zinc-800 shadow-xs overflow-hidden flex flex-col md:flex-row min-h-[680px]">
            {dossierInner}
          </div>
        </div>
      ) : (
        <MasterModal
          isOpen={isOpen}
          onClose={onClose}
          width="xl"
          leadIcon={
            <div className="w-10 h-10 rounded-full bg-[#F0F0EC] dark:bg-zinc-800 border border-[#E3E3DF] dark:border-zinc-700 flex items-center justify-center font-semibold text-xs text-[#12141A] dark:text-white shrink-0 overflow-hidden relative">
              <span>{getInitials(formData.fullName || employeeHeader?.name || currentUser?.name || 'User')}</span>
              {formData.avatar || employeeHeader?.avatar || currentUser?.avatar ? (
                <img
                  src={resolveAvatarUrl(formData.avatar || employeeHeader?.avatar || currentUser?.avatar)}
                  alt="Avatar"
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                />
              ) : null}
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
                    className="h-10 px-3.5 rounded-[8px] bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVerifyDossier('rejected')}
                    disabled={isSaving}
                    className="h-10 px-3 rounded-[8px] border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium text-xs transition-colors cursor-pointer"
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
          {dossierInner}
        </MasterModal>
      )}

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
