import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  ArrowLeft,
  Search,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  Building,
  Calendar,
  Clock,
  CreditCard,
  CheckCircle2,
  CalendarCheck,
  Award,
  ShieldCheck,
  Shield,
  Download,
  Printer,
  Sparkles,
  User,
  Heart,
  Home,
  FileText,
  Laptop,
  Coins,
  ChevronRight,
  TrendingUp,
  Percent,
  Check,
  AlertCircle,
  Users,
  Sliders,
  Factory,
  Building2,
  Lock,
  Timer,
  Edit2,
  X,
  Eye,
  Upload,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCw,
  ExternalLink,
  FileCheck,
  FileX,
  Plus,
  Image as ImageIcon,
  Smartphone,
  UserMinus,
  Key,
  Camera,
  Wallet,
  Layers,
  CalendarPlus,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { SectionLoader } from '../common/Loader';
import { getExtendedEmployeeDetails, ExtendedEmployeeDetails } from '../../utils/employeeExtendedData';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';
import { BackendEmployee, employeeService, assetService, documentService, adminService, resolveAvatarUrl } from '../../services/api';
import { EmployeeIdCardTabView } from '../idcard/EmployeeIdCardTabView';
import { canViewEmployeeProfile } from '../../utils/employeeScoping';
import { ShiftItem, KycDocumentItem, BranchItem } from '../../types/hrms';
import { MasterModal } from '../common/MasterModal';
import { Input } from '../ui/input';
import { ResetPasswordModal } from '../modals/ResetPasswordModal';
import { EmployeeMasterModal } from '../modals/EmployeeMasterModal';
import { AvatarCropModal } from '../modals/AvatarCropModal';
import { EditJobHierarchyModal } from '../modals/EditJobHierarchyModal';
import { LetterWizardModal } from '../modals/LetterWizardModal';
import { EmployeeAttendanceTab } from './employee-detail/EmployeeAttendanceTab';
import { EmployeePayslipsTab } from './employee-detail/EmployeePayslipsTab';
import { EmployeeLeavesTab } from './employee-detail/EmployeeLeavesTab';
import { EmployeeLoansTab } from './employee-detail/EmployeeLoansTab';
import { DocumentsManager } from '../documents/DocumentsManager';

const SUB_CATEGORY_LABELS: Record<string, string> = {
  pan_proof: 'Income Tax PAN Card',
  aadhar_proof: 'Aadhaar Identity Card',
  uan_proof: 'EPFO UAN Passbook / Card',
  esic_proof: 'ESIC Pehchan Card',
  driving_license: 'Driving License',
  passport: 'Passport Document',
  voter_id: 'Voter ID Card',
  bank_cheque: 'Cancelled Cheque / Bank Passbook',
  other_compliance: 'Statutory Compliance Record',
};

interface EmployeeDetailViewProps {
  initialEmployeeId?: string;
  onBack?: () => void;
}

export const EmployeeDetailView: React.FC<EmployeeDetailViewProps> = ({ initialEmployeeId, onBack }) => {
  const {
    selectedEmployee,
    setSelectedEmployee,
    setActiveTab,
    employees: contextEmployees,
    showToast,
    setModalState,
    currentUser,
    setCurrentUser,
    activeRole,
    shifts,
    updateEmployeeShift,
    updateEmployeeManager,
    refreshEmployees,
    openExitEmployeeModal,
  } = useHRMS();

  const canManage =
    activeRole === 'super_admin' ||
    activeRole === 'hr_manager' ||
    (activeRole as string) === 'admin' ||
    currentUser.role === 'super_admin' ||
    currentUser.role === 'hr_manager' ||
    (currentUser.role as string) === 'admin';

  // Active employee resolution with authorization fallback
  const allEmployees = contextEmployees.length > 0 ? contextEmployees : MASTER_EMPLOYEES;
  const currentEmp =
    (selectedEmployee && canViewEmployeeProfile(currentUser, selectedEmployee) ? selectedEmployee : null) ||
    (initialEmployeeId
      ? allEmployees.find(
          (e) =>
            (e.id === initialEmployeeId || e.employee_code === initialEmployeeId) &&
            canViewEmployeeProfile(currentUser, e)
        )
      : null) ||
    allEmployees.find((e) => canViewEmployeeProfile(currentUser, e)) ||
    allEmployees[0];

  const [employee, setEmployee] = useState<BackendEmployee>(currentEmp);
  const [activeTab, setActiveDetailTab] = useState<
    'attendance' | 'payslips' | 'leaves' | 'salary' | 'loans' | 'personal' | 'statutory' | 'job' | 'timeline' | 'assets' | 'idcard' | 'documents'
  >('attendance');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  // Reset avatar error when inspecting a different employee
  useEffect(() => {
    setAvatarError(false);
  }, [employee?.id, employee?.employee_code, (employee as any)?.avatar]);

  // System Branches
  const [systemBranches, setSystemBranches] = useState<BranchItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    adminService
      .getBranches()
      .then((res) => {
        if (isMounted && res?.success && Array.isArray(res.data)) {
          setSystemBranches(res.data);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Change Manager Modal State
  const [isManagerModalOpen, setIsManagerModalOpen] = useState(false);
  const [managerSearchQuery, setManagerSearchQuery] = useState('');
  const [selectedManager, setSelectedManager] = useState<BackendEmployee | null>(null);
  const [isUpdatingManager, setIsUpdatingManager] = useState(false);

  // Change Shift Modal State
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [selectedShiftItem, setSelectedShiftItem] = useState<ShiftItem | null>(null);
  const [isUpdatingShift, setIsUpdatingShift] = useState(false);

  // Reset Password Modal State
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);

  // Edit Job & Hierarchy Modal State
  const [isEditJobModalOpen, setIsEditJobModalOpen] = useState(false);
  const [jobModalFocusField, setJobModalFocusField] = useState<
    | 'department'
    | 'designation'
    | 'manager'
    | 'branch'
    | 'workingSite'
    | 'shift'
    | 'category'
    | 'joiningDate'
    | 'role'
    | 'mobilePunch'
    | undefined
  >(undefined);

  const handleOpenEditJobModal = (field?: any) => {
    setJobModalFocusField(field);
    setIsEditJobModalOpen(true);
  };

  // Master Dossier Modal State (Admin / HR full 8-section editor)
  const [isMasterModalOpen, setIsMasterModalOpen] = useState(false);

  // Letter Wizard Modal State
  const [letterModal, setLetterModal] = useState<{
    isOpen: boolean;
    type: 'offer' | 'appointment' | 'confirmation' | 'termination';
  }>({ isOpen: false, type: 'appointment' });

  // Confirm Probation Modal State
  const [isConfirmProbationOpen, setIsConfirmProbationOpen] = useState(false);
  const [confirmNotes, setConfirmNotes] = useState('');
  const [isConfirmingProbation, setIsConfirmingProbation] = useState(false);

  // Extend Probation Modal State
  const [isExtendProbationOpen, setIsExtendProbationOpen] = useState(false);
  const [extendMonths, setExtendMonths] = useState(1);
  const [extendReason, setExtendReason] = useState('');
  const [isExtendingProbation, setIsExtendingProbation] = useState(false);

  const isProbation =
    employee.probationStatus === 'probation' ||
    (employee as any).confirmationStatus === 'probation' ||
    (employee as any).isProbation === true;

  const probationDaysLeft = useMemo(() => {
    const end = employee.probationEndDate || (employee as any).probation_end_date;
    if (!end) return null;
    const endDate = new Date(end);
    const now = new Date();
    const diffTime = endDate.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }, [employee.probationEndDate, (employee as any).probation_end_date]);

  const handleConfirmProbation = async () => {
    setIsConfirmingProbation(true);
    try {
      await employeeService.confirmEmployee(employee.id, { remarks: confirmNotes });
      showToast(`✓ ${employee.name} is now confirmed as Permanent employee. 18 days annual leave allocated.`);
      setIsConfirmProbationOpen(false);
      setConfirmNotes('');
      setEmployee((prev) => ({
        ...prev,
        probationStatus: 'confirmed',
        confirmationStatus: 'confirmed',
        confirmedAt: new Date().toISOString(),
      }));
      refreshEmployees();
      setLetterModal({
        isOpen: true,
        type: 'confirmation',
      });
    } catch (err: any) {
      showToast(err.message || 'Failed to confirm employee probation');
    } finally {
      setIsConfirmingProbation(false);
    }
  };

  const handleExtendProbation = async () => {
    if (!extendReason.trim()) {
      showToast('Please provide a reason for extending probation.');
      return;
    }
    setIsExtendingProbation(true);
    try {
      const res = await employeeService.extendProbation(employee.id, {
        months: extendMonths,
        reason: extendReason,
      });
      showToast(`✓ ${employee.name}'s probation has been extended by ${extendMonths} month(s).`);
      setIsExtendProbationOpen(false);
      setExtendReason('');
      if (res?.data?.probationEndDate) {
        setEmployee((prev) => ({
          ...prev,
          probationEndDate: res.data.probationEndDate,
        }));
      }
      refreshEmployees();
    } catch (err: any) {
      showToast(err.message || 'Failed to extend employee probation');
    } finally {
      setIsExtendingProbation(false);
    }
  };

  // Profile Photo Upload & Cropper State
  const [isAvatarCropOpen, setIsAvatarCropOpen] = useState(false);
  const [cropAvatarSrc, setCropAvatarSrc] = useState<string>('');
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);

  // Photo file selection handler
  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCropAvatarSrc(reader.result as string);
      setIsAvatarCropOpen(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Save cropped avatar to backend and update local & context states
  const handleApplyCroppedAvatar = async (croppedDataUrl: string) => {
    if (!employee?.id) return;
    setIsSavingAvatar(true);
    try {
      const targetId = employee.id || employee.employee_code;
      const res = await employeeService.updateEmployee(targetId, {
        avatar: croppedDataUrl,
      });
      const canonicalAvatar = res?.data?.avatar ? resolveAvatarUrl(res.data.avatar) : croppedDataUrl;
      const canonicalFace = res?.data?.facePhotoUrl ? resolveAvatarUrl(res.data.facePhotoUrl) : employee.facePhotoUrl;

      const updated = {
        ...employee,
        avatar: canonicalAvatar,
        ...(canonicalFace ? { facePhotoUrl: canonicalFace } : {}),
        user: {
          ...((employee as any).user || {}),
          avatar: canonicalAvatar,
        },
      };

      setEmployee(updated);
      setSelectedEmployee(updated);
      setAvatarError(false);
      try {
        sessionStorage.setItem('selected_employee_data', JSON.stringify(updated));
        sessionStorage.setItem('selected_employee_code', String(updated.employee_code));
      } catch {}

      const cleanUserId = currentUser?.id ? currentUser.id.replace(/^usr-/, '') : '';
      const isSelfUpdate = Boolean(
        currentUser &&
          (employee.id === currentUser.id ||
            employee.id === cleanUserId ||
            (currentUser.employeeCode &&
              (employee.employee_code === currentUser.employeeCode ||
                (employee as any).employeeCode === currentUser.employeeCode)) ||
            (currentUser.email &&
              employee.email &&
              employee.email.toLowerCase() === currentUser.email.toLowerCase()))
      );
      if (isSelfUpdate && setCurrentUser) {
        const syncedUser = {
          ...currentUser,
          avatar: canonicalAvatar,
          ...(canonicalFace ? { facePhotoUrl: canonicalFace } : {}),
        };
        setCurrentUser(syncedUser);
        try {
          localStorage.setItem('hrms_user_data', JSON.stringify(syncedUser));
          localStorage.setItem('hrms_user', JSON.stringify(syncedUser));
        } catch {}
      }

      if (refreshEmployees) refreshEmployees();
      showToast(`Profile photo updated successfully for ${employee.name}`);
      setIsAvatarCropOpen(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to update profile photo.');
    } finally {
      setIsSavingAvatar(false);
    }
  };

  // Handle saving master dossier updates (8 sections)
  const handleMasterSaved = (updatedMaster: any) => {
    const updated = {
      ...employee,
      name: updatedMaster.fullName || employee.name,
      phone: updatedMaster.personalMobile || employee.phone,
      email: updatedMaster.officialEmail || employee.email,
      department: updatedMaster.department || employee.department,
      designation: updatedMaster.designation || employee.designation,
      branch: updatedMaster.location || updatedMaster.branch || employee.branch,
      shift: updatedMaster.shift || employee.shift,
      panNumber: updatedMaster.panNumber || (employee as any).panNumber,
      aadharNumber: updatedMaster.aadhaarNumber || (employee as any).aadharNumber,
      avatar: updatedMaster.avatar || employee.avatar,
      master: { ...((employee as any).master || {}), ...updatedMaster },
    };
    setEmployee(updated);
    setSelectedEmployee(updated);
    try {
      sessionStorage.setItem('selected_employee_data', JSON.stringify(updated));
      sessionStorage.setItem('selected_employee_code', String(updated.employee_code));
    } catch {}
    if (refreshEmployees) refreshEmployees();
    showToast(`Master Dossier updated successfully for ${updated.name}`);
    setIsMasterModalOpen(false);
  };

  const handleOpenManagerModal = () => {
    const curMgrName = (employee.reporting_manager || '').trim().toLowerCase();
    const curMgrId = (employee as any).reportingManagerId || (employee as any).reporting_manager_id;
    const foundMgr = allEmployees.find(
      (m) =>
        (curMgrId && m.id === curMgrId) ||
        (curMgrName && m.name.toLowerCase() === curMgrName)
    );
    setSelectedManager(foundMgr || null);
    setManagerSearchQuery('');
    setIsManagerModalOpen(true);
  };

  const handleSaveManager = async () => {
    if (!selectedManager || !employee?.id) return;
    setIsUpdatingManager(true);
    try {
      const targetId = employee.id || employee.employee_code;
      const result = await updateEmployeeManager(targetId, selectedManager.name, selectedManager.id);
      const managerName = result?.reporting_manager || result?.reportingManagerName || selectedManager.name;
      const managerId = result?.reportingManagerId || result?.reporting_manager_id || selectedManager.id;
      const updated = {
        ...employee,
        reporting_manager: managerName,
        reportingManager: managerName,
        reportingManagerName: managerName,
        reporting_manager_id: managerId,
        reportingManagerId: managerId,
      };
      setEmployee(updated);
      setSelectedEmployee(updated);
      try {
        sessionStorage.setItem('selected_employee_data', JSON.stringify(updated));
        sessionStorage.setItem('selected_employee_code', String(updated.employee_code));
      } catch {}
      setIsManagerModalOpen(false);
      refreshEmployees();
    } catch {
      // Toast handled in context
    } finally {
      setIsUpdatingManager(false);
    }
  };

  const handleOpenShiftModal = () => {
    const curShiftId = (employee as any).shiftId;
    const curShiftText = employee.shift || '';
    const foundShift = shifts.find(
      (s) =>
        (curShiftId && s.id === curShiftId) ||
        curShiftText.includes(`Shift ${s.code}`) ||
        curShiftText.includes(s.name)
    );
    setSelectedShiftItem(foundShift || shifts[0] || null);
    setIsShiftModalOpen(true);
  };

  const handleSaveShift = async () => {
    if (!selectedShiftItem || !employee?.id) return;
    setIsUpdatingShift(true);
    try {
      const shiftString = `Shift ${selectedShiftItem.code} (${selectedShiftItem.inTime} - ${selectedShiftItem.outTime})`;
      await updateEmployeeShift(employee.id, shiftString, selectedShiftItem.id);
      setEmployee((prev: any): any => ({ ...prev, ...kycFormData }));
      setIsShiftModalOpen(false);
    } catch {
      // Toast handled in context
    } finally {
      setIsUpdatingShift(false);
    }
  };

  // Toggle CMK Mobile Punch permission
  const [updatingMobilePunch, setUpdatingMobilePunch] = useState(false);

  const handleToggleMobilePunch = async () => {
    if (!canManage) {
      showToast('Only HR Managers and Admins can toggle mobile punch permissions.');
      return;
    }
    const newStatus = !employee.allowMobilePunch;
    try {
      setUpdatingMobilePunch(true);
      const targetId = employee.id || employee.employee_code;
      const res = await employeeService.updateEmployee(targetId, {
        allowMobilePunch: newStatus,
      });
      const updated = {
        ...employee,
        allowMobilePunch: newStatus,
        ...(res?.data || {}),
      };
      setEmployee(updated);
      setSelectedEmployee(updated);
      try {
        sessionStorage.setItem('selected_employee_data', JSON.stringify(updated));
        sessionStorage.setItem('selected_employee_code', String(updated.employee_code));
      } catch {}
      if (refreshEmployees) refreshEmployees();
      showToast(
        newStatus
          ? `Granted CMK Mobile Punch permission for ${employee.name}`
          : `Revoked CMK Mobile Punch permission for ${employee.name}`
      );
    } catch (err: any) {
      showToast(err.response?.data?.message || err.message || 'Failed to update mobile punch permission');
    } finally {
      setUpdatingMobilePunch(false);
    }
  };

  // Always start at the top of the page when employee detail loads or employee changes
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTop = 0;
    }
  }, [employee?.id, initialEmployeeId]);

  // Sync when selectedEmployee updates
  useEffect(() => {
    if (selectedEmployee) {
      setEmployee(selectedEmployee);
    }
  }, [selectedEmployee]);

  // Fetch live backend details if available on mount & hard refresh
  useEffect(() => {
    const targetId = employee?.id || employee?.employee_code;
    if (targetId) {
      employeeService.getEmployeeById(targetId).then((res) => {
        if (res.success && res.data) {
          const freshData: any = res.data;
          setEmployee((prev) => {
            const merged: any = {
              ...prev,
              ...freshData,
              reporting_manager: freshData.reporting_manager || freshData.reportingManagerName || prev.reporting_manager,
              reportingManager: freshData.reportingManager || freshData.reportingManagerName || (prev as any)?.reportingManager,
              reportingManagerName: freshData.reportingManagerName || (prev as any)?.reportingManagerName,
              allowMobilePunch: freshData.allowMobilePunch !== undefined ? Boolean(freshData.allowMobilePunch) : prev.allowMobilePunch,
            };
            try {
              sessionStorage.setItem('selected_employee_data', JSON.stringify(merged));
              sessionStorage.setItem('selected_employee_code', String(merged.employee_code));
            } catch {}
            return merged;
          });
          setSelectedEmployee(freshData as BackendEmployee);
        }
      }).catch(() => {
        // graceful offline fallback
      });
    }
  }, [employee?.id, employee?.employee_code]);

  const [liveAssets, setLiveAssets] = useState<any[] | null>(null);
  const [isLoadingAssets, setIsLoadingAssets] = useState(false);

  // Fetch live assigned assets from Asset Inventory
  useEffect(() => {
    if (employee?.id) {
      setIsLoadingAssets(true);
      assetService
        .getAssets({ employeeId: employee.id })
        .then((res) => {
          if (res.success && Array.isArray(res.data)) {
            setLiveAssets(res.data);
          }
        })
        .catch(() => {
          // Graceful fallback to static profile assets
        })
        .finally(() => setIsLoadingAssets(false));
    }
  }, [employee?.id]);

  // Statutory Compliance & KYC Documents State
  const [complianceDocs, setComplianceDocs] = useState<KycDocumentItem[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);

  // Edit KYC Modal State
  const [isEditKycModalOpen, setIsEditKycModalOpen] = useState(false);
  const [isUpdatingKyc, setIsUpdatingKyc] = useState(false);
  const [kycFormData, setKycFormData] = useState({
    panNumber: '',
    aadharNumber: '',
    uanNumber: '',
    esicNumber: '',
    drivingLicense: '',
    passportNumber: '',
    voterId: '',
    kycStatus: 'pending',
  });

  // Upload Proof Modal State
  const [isUploadProofModalOpen, setIsUploadProofModalOpen] = useState(false);
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [uploadSubCategory, setUploadSubCategory] = useState<string>('pan_proof');
  const [uploadDocTitle, setUploadDocTitle] = useState<string>('');
  const [selectedProofFile, setSelectedProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);

  // Interactive Lightbox / Viewer State
  const [viewingDoc, setViewingDoc] = useState<KycDocumentItem | null>(null);
  const [viewerZoom, setViewerZoom] = useState<number>(1);
  const [viewerRotation, setViewerRotation] = useState<number>(0);
  const [isVerifyingDoc, setIsVerifyingDoc] = useState(false);

  // Fetch compliance documents
  const fetchComplianceDocs = async () => {
    if (!employee?.id) return;
    setIsLoadingDocs(true);
    try {
      const res = await documentService.getDocuments({ employeeId: employee.id });
      if (res.success && Array.isArray(res.data)) {
        setComplianceDocs(res.data);
      }
    } catch (err) {
      console.error('Failed to load compliance documents:', err);
    } finally {
      setIsLoadingDocs(false);
    }
  };

  useEffect(() => {
    fetchComplianceDocs();
  }, [employee?.id]);

  const handleOpenEditKycModal = () => {
    setKycFormData({
      panNumber: (employee as any).panNumber || details.panNumber || '',
      aadharNumber: (employee as any).aadharNumber || details.aadharNumber || '',
      uanNumber: (employee as any).uanNumber || details.uanNumber || '',
      esicNumber: (employee as any).esicNumber || details.esicNumber || '',
      drivingLicense: (employee as any).drivingLicense || details.drivingLicense || '',
      passportNumber: (employee as any).passportNumber || details.passportNumber || '',
      voterId: (employee as any).voterId || details.voterId || '',
      kycStatus: (employee as any).kycStatus || details.kycStatus || 'pending',
    });
    setIsEditKycModalOpen(true);
  };

  const handleSaveKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee?.id) return;
    setIsUpdatingKyc(true);
    try {
      const res = await employeeService.updateEmployee(employee.id, kycFormData);
      if (res.success) {
        setEmployee((prev: any) => ({
          ...prev,
          ...kycFormData,
        } as BackendEmployee));
        showToast('Government KYC & statutory IDs successfully updated.');
        setIsEditKycModalOpen(false);
      } else {
        showToast((res as any).error?.message || (res as any).message || 'Failed to update KYC details');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to update KYC details');
    } finally {
      setIsUpdatingKyc(false);
    }
  };

  const handleOpenUploadProofModal = (subCat: string = 'pan_proof', defaultTitle?: string) => {
    setUploadSubCategory(subCat);
    setUploadDocTitle(defaultTitle || SUB_CATEGORY_LABELS[subCat] || '');
    setSelectedProofFile(null);
    setProofPreviewUrl(null);
    setIsUploadProofModalOpen(true);
  };

  const handleProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedProofFile(file);
      if (file.type.startsWith('image/')) {
        setProofPreviewUrl(URL.createObjectURL(file));
      } else {
        setProofPreviewUrl(null);
      }
      if (!uploadDocTitle) {
        setUploadDocTitle(SUB_CATEGORY_LABELS[uploadSubCategory] || file.name);
      }
    }
  };

  const handleUploadProofSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProofFile || !employee?.id) {
      showToast('Please select a photo or document file to upload.');
      return;
    }
    setIsUploadingProof(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedProofFile);
      formData.append('employeeId', employee.id);
      formData.append('category', 'compliance');
      formData.append('subCategory', uploadSubCategory);
      formData.append('name', uploadDocTitle.trim() || SUB_CATEGORY_LABELS[uploadSubCategory] || selectedProofFile.name);

      const res = await documentService.upload(formData);
      if (res.success) {
        showToast('Proof document uploaded successfully under statutory compliance.');
        setIsUploadProofModalOpen(false);
        setSelectedProofFile(null);
        setProofPreviewUrl(null);
        await fetchComplianceDocs();
      } else {
        showToast((res as any).error?.message || (res as any).message || 'Failed to upload proof document');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to upload proof document');
    } finally {
      setIsUploadingProof(false);
    }
  };

  const handleVerifyDocument = async (docId: string, status: 'verified' | 'rejected') => {
    setIsVerifyingDoc(true);
    try {
      const res = await documentService.verifyDocument(docId, status);
      if (res.success) {
        showToast(`Document marked as ${status}.`);
        setComplianceDocs((prev) =>
          prev.map((d) => (d.id === docId ? { ...d, verificationStatus: status } : d))
        );
        if (viewingDoc && viewingDoc.id === docId) {
          setViewingDoc((prev: KycDocumentItem | null) => (prev ? { ...prev, verificationStatus: status } : null));
        }
      } else {
        showToast('Failed to update verification status');
      }
    } catch (err: any) {
      showToast(err.message || 'Error updating verification status');
    } finally {
      setIsVerifyingDoc(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this compliance proof document?')) return;
    try {
      const res = await documentService.deleteDocument(docId);
      if (res.success) {
        showToast('Compliance proof document deleted.');
        setComplianceDocs((prev) => prev.filter((d) => d.id !== docId));
        if (viewingDoc?.id === docId) {
          setViewingDoc(null);
        }
      } else {
        showToast('Failed to delete document');
      }
    } catch (err: any) {
      showToast(err.message || 'Error deleting document');
    }
  };

  const openProofViewer = (doc: KycDocumentItem) => {
    setViewingDoc(doc);
    setViewerZoom(1);
    setViewerRotation(0);
  };

  const details: ExtendedEmployeeDetails = getExtendedEmployeeDetails(employee);

  // Match system branch for the employee's assigned working site / campus
  const matchedBranch = useMemo(() => {
    const ws = (details.workingSite || '').trim().toLowerCase();
    const br = (details.branch || '').trim().toLowerCase();
    const bid = ((employee as any)?.branchId || (employee as any)?.branch_id || '').trim().toLowerCase();
    const wsid = ((employee as any)?.workingSiteId || (employee as any)?.working_site_id || '').trim().toLowerCase();

    return (
      systemBranches.find(
        (b) =>
          (bid && b.id.toLowerCase() === bid) ||
          (wsid && b.id.toLowerCase() === wsid) ||
          (b.name && b.name.toLowerCase() === ws) ||
          (b.code && b.code.toLowerCase() === ws) ||
          (b.name && b.name.toLowerCase() === br) ||
          (b.code && b.code.toLowerCase() === br)
      ) || null
    );
  }, [systemBranches, details.workingSite, details.branch, employee]);

  const displayWorkingSite = useMemo(() => {
    if (matchedBranch) {
      return `${matchedBranch.name} (${matchedBranch.code})`;
    }
    // If workingSite is set and not a generic office/plant
    if (details.workingSite && !['office', 'plant'].includes(details.workingSite.toLowerCase().trim())) {
      return details.workingSite;
    }
    return details.branch || details.workingSite || 'Head Office';
  }, [matchedBranch, details.workingSite, details.branch]);

  // Resolved profile photo: use canonical employee.avatar from API, falling back to facePhotoUrl only if empty/default
  const profilePhoto = useMemo(() => {
    const isDefaultOrEmpty = (src?: string | null) => {
      if (!src) return true;
      const s = src.trim();
      return (
        !s ||
        s === 'null' ||
        s === 'undefined' ||
        s.includes('api.dicebear.com') ||
        s.includes('photo-1500000000000') ||
        s.includes('photo-1534528741775-53994a69daeb')
      );
    };

    if (!isDefaultOrEmpty(employee?.avatar)) {
      return employee.avatar!.trim();
    }

    const biometricPhoto = [
      employee?.facePhotoUrl,
      (employee as any)?.faceEnrollment?.facePhotoUrl,
    ]
      .find((s) => Boolean(s && s.trim()))
      ?.trim();

    if (biometricPhoto) return biometricPhoto;

    return employee?.avatar?.trim() || '';
  }, [employee?.avatar, employee?.facePhotoUrl]);

  const hasProfilePhoto = Boolean(profilePhoto && !avatarError);

  // First two letters of name initials fallback (e.g., 'RS' for Ravi Sardhara)
  const employeeInitials = useMemo(() => {
    const parts = (details.name || employee?.name || 'RS').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'EM';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [details.name, employee?.name]);

  // Only permit searching employees that the viewer is authorized to inspect
  const accessibleEmployees = allEmployees.filter((e) => canViewEmployeeProfile(currentUser, e));

  const searchResults = searchQuery.trim()
    ? accessibleEmployees
        .filter((e) => {
          const q = searchQuery.toLowerCase().trim();
          return (
            e.name.toLowerCase().includes(q) ||
            e.employee_code.toLowerCase().includes(q) ||
            e.department.toLowerCase().includes(q) ||
            e.designation.toLowerCase().includes(q)
          );
        })
        .slice(0, 8)
    : [];

  const handleSelectEmployee = (emp: BackendEmployee) => {
    if (!canViewEmployeeProfile(currentUser, emp)) {
      showToast(`Access Restricted: You are not authorized to view ${emp.name}'s dossier.`);
      return;
    }
    setEmployee(emp);
    setSelectedEmployee(emp);
    setSearchQuery('');
    setIsSearchOpen(false);
    showToast(`Loaded dossier for ${emp.name} (${emp.employee_code})`);
  };

  const handlePrintDossier = () => {
    window.print();
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      setActiveTab(activeRole === 'department_manager' ? 'overview' : 'employees');
    }
  };

  // Authorization Security Screen
  const isAuthorized = canViewEmployeeProfile(currentUser, employee);
  if (!isAuthorized) {
    return (
      <div className="min-h-[480px] flex flex-col items-center justify-center p-8 bg-white rounded-3xl border border-slate-200 text-center select-none shadow-xs">
        <div className="w-16 h-16 rounded-3xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center text-rose-600 mb-4 shadow-sm">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900 tracking-tight">Confidential Personnel Dossier</h2>
        <p className="text-xs text-slate-500 max-w-md mt-1.5 leading-relaxed">
          {activeRole === 'employee'
            ? "Employee Self-Service (ESS) accounts are restricted from inspecting colleague compensation, statutory documents, and personnel records."
            : "Department Managers may only inspect detailed personnel records for subordinates directly within their departmental squad."}
        </p>
        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={handleBack}
            className="px-5 py-2.5 rounded-2xl bg-[#111214] hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-sm"
          >
            ← Return to Directory
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* 1. TOP UTILITY ACTION BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleBack}
            className="rounded-2xl border-slate-200 text-primaryText hover:bg-slate-50 font-bold"
            icon={<ArrowLeft className="w-4 h-4" />}
          >
            Back to Directory
          </Button>
          <div className="h-4 w-px bg-slate-200 hidden sm:block" />
          <span className="text-xs text-secondaryText font-medium hidden sm:inline">
            Human Resources / Workforce Directory / Employee Profile
          </span>
        </div>

        {/* Quick Employee Search & Switcher Widget */}
        <div className="flex items-center gap-2 relative">
          {activeRole !== 'employee' && (
            <div className="relative w-72 sm:w-80 md:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onFocus={() => setIsSearchOpen(true)}
                placeholder="Search employee (Name, Code 12, 8, 2002)..."
                className="w-full bg-slate-50 text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 focus:bg-white focus:border-[#111214] outline-none font-medium transition-all"
              />

              {/* Live Search Dropdown */}
              {isSearchOpen && searchResults.length > 0 && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 max-h-80 overflow-y-auto">
                  <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    Select Employee to Inspect
                  </div>
                  {searchResults.map((resEmp) => (
                    <button
                      key={resEmp.id}
                      onClick={() => handleSelectEmployee(resEmp)}
                      className="w-full px-3 py-2.5 hover:bg-slate-50 flex items-center gap-2.5 text-left transition-colors border-b border-slate-50 last:border-0 cursor-pointer"
                    >
                      <Avatar
                        src={resEmp.avatar}
                        name={resEmp.name}
                        className="w-8 h-8 rounded-full shrink-0 ring-1 ring-slate-200"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-primaryText truncate">{resEmp.name}</span>
                          <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded-md shrink-0">
                            {resEmp.employee_code}
                          </span>
                        </div>
                        <p className="text-[10px] text-secondaryText truncate">{resEmp.designation} • {resEmp.department}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {canManage && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsMasterModalOpen(true)}
              className="rounded-2xl font-bold bg-[#18181b] hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900 shrink-0 shadow-xs cursor-pointer"
              icon={<Sliders className="w-3.5 h-3.5" />}
            >
              Edit Master Dossier
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handlePrintDossier}
            className="rounded-2xl border-slate-200 text-primaryText hover:bg-slate-50 shrink-0 font-bold"
            icon={<Printer className="w-3.5 h-3.5" />}
          >
            Print Dossier
          </Button>
        </div>
      </div>

      {/* Hidden file input for employee avatar update */}
      <input
        ref={avatarFileInputRef}
        type="file"
        accept="image/png, image/jpeg, image/webp"
        className="hidden"
        onChange={handlePhotoFileChange}
      />

      {/* 2. MINIMAL CLEAN EMPLOYEE PROFILE HEADER CARD */}
      <div className="rounded-2xl bg-white dark:bg-[#18191c] p-6 sm:p-7 border border-neutral-200/90 dark:border-neutral-800 shadow-xs">
        {/* Top Header: Avatar + Identity and Mobile Punch Widget */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* Minimal Squircle Avatar with Admin/HR Change Photo Capability */}
            <div
              onClick={canManage ? () => avatarFileInputRef.current?.click() : undefined}
              className={`relative group/avatar w-14 h-14 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl bg-[#eae7df] dark:bg-neutral-800 text-[#3a3832] dark:text-neutral-200 font-semibold text-lg sm:text-xl flex items-center justify-center shrink-0 select-none overflow-hidden shadow-2xs ${
                canManage ? 'cursor-pointer' : ''
              }`}
              title={canManage ? 'Click to change profile photo' : undefined}
            >
              {hasProfilePhoto ? (
                <img
                  src={resolveAvatarUrl(profilePhoto)}
                  alt={details.name}
                  className="w-full h-full object-cover rounded-xl sm:rounded-2xl transition-transform duration-300 group-hover/avatar:scale-105"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <span>{employeeInitials}</span>
              )}
              {canManage && (
                <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] opacity-0 group-hover/avatar:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-bold gap-0.5">
                  <Camera className="w-4 h-4" />
                  <span>Change</span>
                </div>
              )}
            </div>

            {/* Employee Name & Title */}
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
                  {details.name}
                </h1>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => avatarFileInputRef.current?.click()}
                    disabled={isSavingAvatar}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 rounded-lg transition-colors cursor-pointer"
                    title="Upload or change employee profile photo"
                  >
                    <Camera className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />
                    <span>{isSavingAvatar ? 'Saving...' : 'Change Photo'}</span>
                  </button>
                )}
              </div>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 font-normal mt-0.5 flex items-center gap-2 flex-wrap">
                <span>{details.designation} · {details.branch || 'Head Office'}</span>
                {(employee as any).payType === 'daily_wage' && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/50">
                    Daily Wage
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Mobile Punch Toggle Switch Widget */}
          <div className="self-start sm:self-auto flex items-center gap-3 px-3.5 py-2 rounded-xl border border-neutral-200/90 dark:border-neutral-700/80 bg-white dark:bg-neutral-900/60 shadow-2xs">
            <span className="text-xs text-neutral-500 dark:text-neutral-400 font-normal">
              Mobile punch
            </span>
            <button
              type="button"
              onClick={canManage ? handleToggleMobilePunch : undefined}
              disabled={updatingMobilePunch || !canManage}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-hidden ${
                employee.allowMobilePunch
                  ? 'bg-[#285c47]'
                  : 'bg-neutral-300 dark:bg-neutral-700'
              } ${!canManage ? 'cursor-not-allowed opacity-70' : ''}`}
              title={canManage ? 'Toggle mobile punch permission' : 'Permission required'}
              role="switch"
              aria-checked={Boolean(employee.allowMobilePunch)}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out mt-0.5 ${
                  employee.allowMobilePunch ? 'translate-x-4 ml-0.5' : 'translate-x-0.5'
                }`}
              />
            </button>
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
              {updatingMobilePunch ? 'Updating...' : employee.allowMobilePunch ? 'Allowed' : 'Denied'}
            </span>
          </div>
        </div>

        {/* Probation Alert & Action Banner */}
        {isProbation && (
          <div className="mt-4 p-4 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0 mt-0.5">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-amber-900 dark:text-amber-100">
                    Employee On Active Probation
                  </h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200">
                    {probationDaysLeft === null
                      ? '3-Month Evaluation'
                      : probationDaysLeft < 0
                      ? 'Evaluation Overdue'
                      : probationDaysLeft === 0
                      ? 'Evaluation Due Today'
                      : `${probationDaysLeft} days remaining`}
                  </span>
                </div>
                <p className="text-xs text-amber-800/90 dark:text-amber-200/90 mt-0.5">
                  Probation period: <strong>{employee.probationStartDate || 'Joining date'}</strong> to <strong>{employee.probationEndDate || 'N/A'}</strong>. Paid leave remains blocked until confirmation.
                </p>
              </div>
            </div>

            {canManage && (
              <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsConfirmProbationOpen(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Confirm Probation</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsExtendProbationOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700 border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200 font-semibold text-xs transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Extend</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLetterModal({
                    isOpen: true,
                    type: 'appointment',
                  })}
                  className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-semibold text-xs transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Appointment Letter</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 4-Column x 2-Row Metadata Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-6 pt-7 pb-2 text-left">
          {/* Row 1, Col 1: Employee ID */}
          <div>
            <div className="text-xs text-neutral-400 dark:text-neutral-500 font-normal mb-1">Employee ID</div>
            <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
              {details.employeeCode
                ? `EMP - ${details.employeeCode.replace(/^EMP[-_ ]*/gi, '').replace(/^EMP[-_ ]*/gi, '').trim() || details.employeeCode}`
                : 'EMP - 3282'}
            </div>
          </div>

          {/* Row 1, Col 2: Employment */}
          <div>
            <div className="text-xs text-neutral-400 dark:text-neutral-500 font-normal mb-1">Employment</div>
            <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
              <span>
                {employee.status === 'resigned'
                  ? 'Resigned'
                  : employee.status === 'terminated'
                  ? 'Terminated'
                  : isProbation
                  ? 'Probation (3 Months)'
                  : `${details.metrics.confirmationStatus || 'Confirmed'}, permanent`}
              </span>
            </div>
          </div>

          {/* Row 1, Col 3: Department */}
          <div>
            <div className="text-xs text-neutral-400 dark:text-neutral-500 font-normal mb-1">Department</div>
            <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
              {details.department || 'IT'}
            </div>
          </div>

          {/* Row 1, Col 4: Work site */}
          <div>
            <div className="text-xs text-neutral-400 dark:text-neutral-500 font-normal mb-1">Work site</div>
            <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>{displayWorkingSite}</span>
            </div>
          </div>

          {/* Row 2, Col 1: Shift */}
          <div
            onClick={canManage ? handleOpenShiftModal : undefined}
            className={canManage ? 'group cursor-pointer' : ''}
            title={canManage ? 'Click to change shift timing' : undefined}
          >
            <div className="text-xs text-neutral-400 dark:text-neutral-500 font-normal mb-1">Shift</div>
            <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5 group-hover:text-black dark:group-hover:text-white transition-colors">
              <span>
                {(() => {
                  const s = employee.shift || details.shift || 'General, 9:30 AM – 6:30 PM';
                  const match = s.match(/^([^(]+)\s*\((.+)\)$/);
                  if (match) {
                    const shiftName = match[1].replace(/Shift/i, '').trim();
                    const timeRange = match[2].replace(/-/g, '–').replace(/\b0(\d):/g, '$1:');
                    return `${shiftName ? shiftName + ', ' : ''}${timeRange}`;
                  }
                  return s.replace(/\b0(\d):/g, '$1:');
                })()}
              </span>
              {canManage && (
                <Edit2 className="w-2.5 h-2.5 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
              )}
            </div>
          </div>

          {/* Row 2, Col 2: Reports to */}
          <div
            onClick={canManage ? handleOpenManagerModal : undefined}
            className={canManage ? 'group cursor-pointer' : ''}
            title={canManage ? 'Click to change reporting manager' : undefined}
          >
            <div className="text-xs text-neutral-400 dark:text-neutral-500 font-normal mb-1">Reports to</div>
            <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5 group-hover:text-black dark:group-hover:text-white transition-colors">
              <span>
                {(employee.reporting_manager || details.reportingManager || 'Ghanshyambhai Chovatiya').replace(/\s*\([^)]*\)/g, '').trim()}
              </span>
              {canManage && (
                <Edit2 className="w-2.5 h-2.5 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
              )}
            </div>
          </div>

          {/* Row 2, Col 3: Email */}
          <div className="min-w-0">
            <div className="text-xs text-neutral-400 dark:text-neutral-500 font-normal mb-1">Email</div>
            <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate" title={details.email}>
              {details.email}
            </div>
          </div>

          {/* Row 2, Col 4: Phone */}
          <div>
            <div className="text-xs text-neutral-400 dark:text-neutral-500 font-normal mb-1">Phone</div>
            <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
              {details.phone ? details.phone.replace(/^\+91\s*/, '') : '96628 55314'}
            </div>
          </div>
        </div>

        {/* Bottom Actions Row */}
        <div className="flex flex-wrap items-center gap-2.5 pt-6 mt-2 border-t border-neutral-100 dark:border-neutral-800/80">
          {canManage && (
            <button
              onClick={() => setIsMasterModalOpen(true)}
              className="px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
              title="Open full 8-section Master Dossier to edit all employee details"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Edit Master Dossier</span>
            </button>
          )}

          <button
            onClick={() => {
              setModalState((prev) => ({
                ...prev,
                editCompensation: employee,
              }));
            }}
            className="px-4 py-2.5 rounded-lg bg-[#18181b] hover:bg-neutral-800 text-white font-medium text-xs transition-colors shadow-2xs cursor-pointer"
          >
            Configure salary & site
          </button>

          {canManage && (
            <button
              onClick={handleOpenShiftModal}
              className="px-3.5 py-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700/80 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-medium text-xs transition-colors cursor-pointer shadow-2xs"
            >
              Assign shift timing
            </button>
          )}

          {canManage && (
            <button
              onClick={handleOpenManagerModal}
              className="px-3.5 py-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700/80 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-medium text-xs transition-colors cursor-pointer shadow-2xs"
            >
              Change manager
            </button>
          )}

          {canManage && (
            <button
              onClick={() => setIsResetPasswordModalOpen(true)}
              className="px-3.5 py-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700/60 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              title={`Reset account password for ${employee.name}`}
            >
              <Key className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Reset password</span>
            </button>
          )}

          <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-1 hidden md:block" />

          <button
            onClick={() => {
              setModalState((prev) => ({
                ...prev,
                viewPayslip: {
                  id: `payslip-${employee.employee_code || 'emp'}-feb-2026`,
                  employeeId: employee.id,
                  employeeName: employee.name,
                  employeeCode: employee.employee_code,
                  department: employee.department,
                  designation: employee.designation,
                  grade: (employee as any).grade || 'STAFF',
                  branch: employee.branch || 'Head Office',
                  division: (employee as any).division || 'Staff Bank Salary',
                  uanNumber: (employee as any).uanNumber || (employee as any).uan_number || '102089703960',
                  panNumber: employee.panNumber || (employee as any).pan || 'XXXXXX070G',
                  month: 'February',
                  year: 2026,
                  basicSalary: details.basicSalary,
                  hra: details.hra,
                  conveyance: details.conveyance,
                  specialAllowance: details.specialAllowance,
                  grossSalary: details.grossSalary,
                  pf: details.pfDeduction,
                  esic: details.esicDeduction,
                  pt: details.ptDeduction,
                  tds: 0,
                  loanEmi: 0,
                  diwaliBonusDeduction: details.diwaliBonusSavings,
                  totalDeductions: details.totalDeductions,
                  netSalary: details.netSalary,
                  paidDays: 28,
                  presentDays: 24,
                  weeklyOffDays: 4,
                  paidOffDays: 0,
                  lwpDays: 0,
                  plDays: 0,
                  balPlDays: 5,
                  paidOn: '2026-02-28',
                  status: 'paid',
                } as any,
              }));
            }}
            className="px-3.5 py-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700/80 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-medium text-xs transition-colors cursor-pointer shadow-2xs"
          >
            Latest payslip
          </button>

          <button
            onClick={() => {
              setModalState((prev) => ({
                ...prev,
                viewIdCard: employee,
              }));
            }}
            className="px-3.5 py-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700/80 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-medium text-xs transition-colors cursor-pointer shadow-2xs"
          >
            Generate ID card
          </button>

          <button
            onClick={() => {
              showToast(`Official verification certificate generated for ${details.name}`);
            }}
            className="px-3.5 py-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700/80 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-medium text-xs transition-colors cursor-pointer shadow-2xs"
          >
            Verify KYC
          </button>

          {canManage && (
            <button
              onClick={() => {
                setLetterModal({
                  isOpen: true,
                  type: isProbation ? 'appointment' : 'confirmation',
                });
              }}
              className="px-3.5 py-2.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-medium text-xs transition-colors cursor-pointer shadow-2xs flex items-center gap-1.5"
              title="Generate Appointment, Confirmation, or Termination letter"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Generate letter...</span>
            </button>
          )}

          {canManage && (
            employee.status === 'resigned' || employee.status === 'terminated' ? (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 text-[#b93838] dark:text-rose-400 font-medium text-xs flex items-center gap-1.5 ml-auto">
                <Lock className="w-3.5 h-3.5 text-rose-400" />
                <span>Access Revoked ({employee.status.toUpperCase()})</span>
              </div>
            ) : (
              <button
                onClick={() => openExitEmployeeModal(employee)}
                className="px-4 py-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-red-200 dark:border-red-900/60 hover:bg-red-50/60 dark:hover:bg-red-950/20 text-[#b93838] dark:text-red-400 font-medium text-xs transition-colors cursor-pointer ml-auto shadow-2xs"
                title="Initiate Resignation or Termination and immediately revoke app & web login"
              >
                Exit employee...
              </button>
            )
          )}
        </div>
      </div>

      {/* 3. SMALL CARD 4 IN A ROW WITH MORE DETAIL */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* CARD 1: Monthly Gross & Annual CTC */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Gross Compensation</span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">{details.metrics.monthlyGrossFormatted}</div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>Annual CTC: <strong className="text-slate-900 dark:text-white font-mono">{details.metrics.annualCtcFormatted}</strong></span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">In-Hand: {details.metrics.netInHandFormatted}</span>
          </div>
        </div>

        {/* CARD 2: Attendance & Punctuality */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Attendance Rate</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">{details.metrics.attendanceRate}</div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>Payable: <strong className="text-slate-900 dark:text-white font-mono">{details.metrics.payableDays}</strong></span>
            <span className="text-sky-600 dark:text-sky-400 font-medium">OT: {details.metrics.overtimeHours}</span>
          </div>
        </div>

        {/* CARD 3: Leave Portfolio Balances */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Available Leaves</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
            {details.metrics.confirmationStatus === 'Probation' ? 0 : details.metrics.leaveBalanceDays} Days
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>Accrual: <strong className="text-slate-900 dark:text-white">{details.metrics.confirmationStatus === 'Probation' ? '0 Days / mo' : '1.5 Days / mo'}</strong></span>
            {details.metrics.confirmationStatus === 'Probation' ? (
              <span className="text-amber-600 dark:text-amber-400 font-medium">Probation</span>
            ) : (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">Accumulative</span>
            )}
          </div>
        </div>

        {/* CARD 4: Tenure & Milestones */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Corporate Tenure</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">{details.metrics.tenureYears}</div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>Joined: <strong className="text-slate-900 dark:text-white font-mono">{details.joiningDate}</strong></span>
            <span className={details.metrics.confirmationStatus === 'Probation' ? 'text-amber-600 dark:text-amber-400 font-medium' : 'text-purple-600 dark:text-purple-400 font-medium'}>
              {details.metrics.confirmationStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Exited Employee Status Banner for HR & Super Admin */}
      {(employee.status === 'resigned' || employee.status === 'terminated') && (
        <div className="p-4 sm:p-5 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                employee.status === 'resigned'
                  ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                  : 'bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
              }`}
            >
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                  {employee.status === 'resigned'
                    ? 'Separation: Voluntary Resignation'
                    : 'Separation: Involuntary Termination'}
                </span>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                  Access Permanently Deactivated
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                This employee's web portal and mobile app login credentials have been revoked. As Super Admin / HR, you retain 100% full view of all historical records, statutory details, payrolls, documents, and audit logs.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            <span className="text-xs font-mono font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
              Audit Verified
            </span>
          </div>
        </div>
      )}

      {/* 4. DETAIL NAVIGATION TABS */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-[var(--color-border)] pb-1 overflow-x-auto no-scrollbar touch-pan-x scroll-smooth">
        {[
          { id: 'attendance', label: 'Attendance History', icon: <Clock className="w-3.5 h-3.5" /> },
          { id: 'payslips', label: 'Monthly Payslips', icon: <FileText className="w-3.5 h-3.5" /> },
          { id: 'leaves', label: 'Leave History & Balances', icon: <CalendarCheck className="w-3.5 h-3.5" /> },
          { id: 'salary', label: 'Salary & Compensation', icon: <Coins className="w-3.5 h-3.5" /> },
          { id: 'loans', label: 'Loans & Advances', icon: <Wallet className="w-3.5 h-3.5" /> },
          { id: 'statutory', label: 'Statutory & Government Compliance', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
          { id: 'documents', label: 'Dossier Documents & Compliance', icon: <FileCheck className="w-3.5 h-3.5" /> },
          { id: 'personal', label: 'Personal & Family Info', icon: <User className="w-3.5 h-3.5" /> },
          { id: 'job', label: 'Job & Organizational Hierarchy', icon: <Briefcase className="w-3.5 h-3.5" /> },
          { id: 'timeline', label: 'Career Lifecycle & Milestones', icon: <TrendingUp className="w-3.5 h-3.5" /> },
          { id: 'assets', label: 'Company Equipment & Assets', icon: <Laptop className="w-3.5 h-3.5" /> },
          { id: 'idcard', label: 'ID Card Generator', icon: <CreditCard className="w-3.5 h-3.5" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveDetailTab(tab.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors shrink-0 whitespace-nowrap flex items-center gap-2 cursor-pointer tap-spring ${
              activeTab === tab.id
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 5. TAB CONTENT PANELS */}

      {/* TAB: ATTENDANCE HISTORY (SINCE JOINING) */}
      {activeTab === 'attendance' && (
        <EmployeeAttendanceTab
          employee={employee}
          details={details}
          canManage={canManage}
          showToast={showToast}
        />
      )}

      {/* TAB: MONTHLY PAYSLIPS REGISTER (SINCE JOINING) */}
      {activeTab === 'payslips' && (
        <EmployeePayslipsTab
          employee={employee}
          details={details}
          canManage={canManage}
          showToast={showToast}
          setModalState={setModalState}
        />
      )}

      {/* TAB: LEAVE HISTORY & REQUESTS */}
      {activeTab === 'leaves' && (
        <EmployeeLeavesTab
          employee={employee}
          details={details}
          canManage={canManage}
          showToast={showToast}
        />
      )}

      {/* TAB: LOANS & ADVANCES */}
      {activeTab === 'loans' && (
        <EmployeeLoansTab
          employee={employee}
          details={details}
          canManage={canManage}
          showToast={showToast}
        />
      )}

      {/* TAB 1: SALARY & STATUTORY STRUCTURE */}
      {activeTab === 'salary' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Earnings Breakdown */}
          <Card className="lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Monthly Salary Components & CTC Breakdown</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Certified wage structure governed by Indian Payment of Wages Act</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="brand" dot>FY 2025-26 Active</Badge>
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, editCompensation: employee }))}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Configure Salary</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Earnings Table */}
              <div className="border border-slate-100 rounded-2xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 font-bold text-xs text-primaryText border-b border-slate-100 flex justify-between">
                  <span>Gross Earnings Components</span>
                  <span className="text-secondaryText">Amount (INR ₹)</span>
                </div>
                <div className="p-4 space-y-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-secondaryText">Basic Salary (60%):</span>
                    <span className="font-bold text-primaryText">₹{details.basicSalary.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-secondaryText">House Rent Allowance (HRA):</span>
                    <span className="font-bold text-primaryText">₹{details.hra.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-secondaryText">Conveyance Allowance:</span>
                    <span className="font-bold text-primaryText">₹{details.conveyance.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-secondaryText">Special Allowance:</span>
                    <span className="font-bold text-primaryText">₹{details.specialAllowance.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex justify-between font-black text-primaryText text-sm">
                    <span>Total Gross Salary:</span>
                    <span className="text-brand-600">₹{details.grossSalary.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Deductions Table */}
              <div className="border border-slate-100 rounded-2xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 font-bold text-xs text-primaryText border-b border-slate-100 flex justify-between">
                  <span>Statutory & Savings Deductions</span>
                  <span className="text-secondaryText">Amount (INR ₹)</span>
                </div>
                <div className="p-4 space-y-3 text-xs">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-secondaryText block">Provident Fund (PF):</span>
                      <span className="text-[10px] font-bold text-slate-500">
                        {details.pfType === 'amount'
                          ? `Fixed Amount (₹${details.pfValue}/mo)`
                          : `${details.pfValue || 12}% of Basic`}
                      </span>
                    </div>
                    <span className="font-bold text-rose-600">₹{details.pfDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  {details.esicApplicable && (
                    <div className="flex justify-between">
                      <span className="text-secondaryText">ESIC Contribution (0.75%):</span>
                      <span className="font-bold text-rose-600">₹{details.esicDeduction.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-secondaryText block">Professional Tax (PT):</span>
                      <span className="text-[10px] font-bold text-slate-500">
                        {details.ptApplicable ? `State Schedule (Default ₹${details.ptAmount || 200}/mo)` : 'Exempted (₹0)'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-rose-600">₹{details.ptDeduction.toLocaleString('en-IN')}</span>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => setModalState((prev) => ({ ...prev, editCompensation: employee }))}
                          className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                          title="Edit Professional Tax (Default ₹200)"
                        >
                          Edit PT
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-secondaryText block">Diwali Bonus Reserve:</span>
                      <span className="text-[10px] font-bold text-slate-500">
                        {details.diwaliBonusType === 'amount'
                          ? `Custom Amount (₹${(details.diwaliBonusValue || 0).toLocaleString('en-IN')}/mo)`
                          : `${details.diwaliBonusValue || 8.33}% of Basic`}
                      </span>
                    </div>
                    <span className="font-bold text-amber-600">₹{details.diwaliBonusSavings.toLocaleString('en-IN')}</span>
                  </div>

                  {/* Active Company Loan EMI Deduction */}
                  {((employee as any)?.activeLoan || (employee as any)?.loans?.some((l: any) => l.status === 'active' && l.balanceAmount > 0)) && (() => {
                    const activeLoanItem = (employee as any)?.activeLoan || (employee as any)?.loans?.find((l: any) => l.status === 'active' && l.balanceAmount > 0);
                    return (
                      <div className="p-2.5 rounded-xl bg-purple-50/60 border border-purple-200 flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-bold text-purple-950">Active Loan Recovery</span>
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-purple-200 text-purple-800">
                              {activeLoanItem?.loanType?.replace('_', ' ') || 'Personal'}
                            </span>
                          </div>
                          <span className="text-[10px] text-purple-700 font-mono">
                            Bal: ₹{Number(activeLoanItem?.balanceAmount || 0).toLocaleString('en-IN')} • {activeLoanItem?.paidMonths || 0}/{activeLoanItem?.tenureMonths || 12} mos
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-rose-600">
                            -₹{Number(activeLoanItem?.monthlyEmi || 0).toLocaleString('en-IN')}
                          </span>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => setModalState((prev) => ({ ...prev, editCompensation: employee }))}
                              className="text-[9px] font-bold px-2 py-0.5 rounded bg-purple-600 text-white hover:bg-purple-700 transition-colors cursor-pointer"
                              title="Edit Monthly Loan Deduction"
                            >
                              Edit EMI
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="pt-3 border-t border-slate-100 flex justify-between font-black text-primaryText text-sm">
                    <span>Total Monthly Deductions:</span>
                    <span className="text-rose-600">₹{details.totalDeductions.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Employer Side Benefits & Provisions (Employer PF & Gratuity / Gechuvity) */}
            <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                    <Building className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-primaryText text-xs">Employer Side Statutory Contributions</h4>
                    <p className="text-[10px] text-secondaryText">Company contributions outside gross deduction pool</p>
                  </div>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => setModalState((prev) => ({ ...prev, editCompensation: employee }))}
                    className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:text-black hover:border-slate-300 shadow-2xs transition-colors"
                  >
                    Configure
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-secondaryText text-[11px] block">Employer PF (12%):</span>
                    <span className="text-[10px] text-slate-500 font-medium">EPF (3.67%) + EPS (8.33%)</span>
                  </div>
                  <strong className="text-emerald-700 font-mono font-bold">
                    ₹{details.employerPfContribution.toLocaleString('en-IN')}
                  </strong>
                </div>

                <div className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-secondaryText text-[11px] block">Gratuity Provision (Gechuvity):</span>
                    <span className="text-[10px] text-slate-500 font-medium">
                      {details.gratuityApplicable ? (details.gratuityType === 'amount' ? `Fixed ₹${details.gratuityValue}/mo` : `${details.gratuityValue || 4.81}% of Basic`) : 'Exempted (₹0)'}
                    </span>
                  </div>
                  <strong className="text-purple-700 font-mono font-bold">
                    ₹{details.gratuityAccrual.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
            </div>

            {/* Net Take-Home Highlight Banner */}
            <div className="mt-4 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/60 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-emerald-900 block">Monthly Net In-Hand Payable</span>
                <p className="text-[11px] text-emerald-700">Calculated after statutory PF, ESIC, PT, and Diwali Savings accumulation.</p>
              </div>
              <div className="text-2xl font-black text-emerald-700">₹{details.netSalary.toLocaleString('en-IN')}</div>
            </div>
          </Card>

          {/* Banking & Disbursal Details */}
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <Building className="w-4 h-4 text-brand-600" />
              <h3 className="text-base font-black text-primaryText">Bank Disbursal Details</h3>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[11px] text-secondaryText block">Designated Bank</span>
                <strong className="text-sm font-black text-primaryText">{details.bankName}</strong>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[11px] text-secondaryText block">Bank Account Number</span>
                <strong className="text-sm font-mono font-black text-primaryText">{details.accountNumber}</strong>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[11px] text-secondaryText block">RTGS / NEFT IFSC Code</span>
                <strong className="text-sm font-mono font-black text-primaryText">{details.ifscCode}</strong>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[11px] text-secondaryText block">Payment Gateway Protocol</span>
                <strong className="text-xs font-bold text-emerald-600 flex items-center gap-1.5 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {details.paymentMode}
                </strong>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: PERSONAL & FAMILY INFORMATION */}
      {activeTab === 'personal' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-brand-600" />
                <h3 className="text-base font-black text-primaryText">Identity & Demographic Profile</h3>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setIsMasterModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Edit in Master Dossier</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Full Legal Name</span>
                <strong className="text-primaryText font-bold">{details.name}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Gender</span>
                <strong className="text-primaryText font-bold">{details.gender}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Date of Birth (Age)</span>
                <strong className="text-primaryText font-bold">{details.birthDate} ({details.age} Years)</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Blood Group</span>
                <strong className="text-primaryText font-bold text-rose-600">{details.bloodGroup}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Marital Status</span>
                <strong className="text-primaryText font-bold">{details.maritalStatus}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Nationality</span>
                <strong className="text-primaryText font-bold">Indian Citizen</strong>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100">
              <h4 className="text-xs font-black text-primaryText mb-3 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-rose-500" /> Emergency Contact Person
              </h4>
              <div className="p-3.5 rounded-2xl bg-rose-50/50 border border-rose-100 flex items-center justify-between text-xs">
                <div>
                  <strong className="text-primaryText font-bold block">{details.emergencyContact.name}</strong>
                  <span className="text-secondaryText text-[11px]">Relationship: {details.emergencyContact.relation}</span>
                </div>
                <span className="font-mono font-bold text-rose-700 bg-white px-3 py-1.5 rounded-xl border border-rose-200">
                  {details.emergencyContact.phone}
                </span>
              </div>
            </div>
          </Card>

          {/* Contact & Residential Addresses */}
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <Home className="w-4 h-4 text-brand-600" />
              <h3 className="text-base font-black text-primaryText">Contact Details & Residential Addresses</h3>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-secondaryText text-[11px] block">Official Email</span>
                  <strong className="text-primaryText font-semibold truncate block">{details.email}</strong>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-secondaryText text-[11px] block">Personal Email</span>
                  <strong className="text-primaryText font-semibold truncate block">{details.personalEmail}</strong>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-secondaryText text-[11px] block">Primary Mobile</span>
                  <strong className="text-primaryText font-semibold">{details.phone}</strong>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-secondaryText text-[11px] block">Alternate Phone</span>
                  <strong className="text-primaryText font-semibold">{details.alternatePhone}</strong>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] font-bold mb-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" /> Permanent Residential Address
                </span>
                <p className="text-xs text-primaryText font-medium leading-relaxed">{details.permanentAddress}</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] font-bold mb-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" /> Current Residence / Living Address
                </span>
                <p className="text-xs text-primaryText font-medium leading-relaxed">{details.currentAddress}</p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: STATUTORY & GOVERNMENT COMPLIANCE */}
      {activeTab === 'statutory' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-black text-primaryText">Government KYC & Tax Identification</h3>
                  <p className="text-xs text-secondaryText">Statutory registrations for Indian Tax, EPFO & ESIC departments</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={details.kycStatus === 'verified' ? 'success' : details.kycStatus === 'rejected' ? 'error' : 'warning'}
                    dot
                  >
                    {details.kycStatus === 'verified' ? 'KYC Verified' : details.kycStatus === 'rejected' ? 'KYC Rejected' : 'KYC Pending'}
                  </Badge>
                  {canManage && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleOpenEditKycModal}
                        className="border-brand-200 text-xs py-1 h-auto text-brand-700 bg-brand-50/50 hover:bg-brand-100 cursor-pointer shadow-2xs font-semibold"
                      >
                        <Edit2 className="w-3.5 h-3.5 mr-1" />
                        Edit IDs
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsMasterModalOpen(true)}
                        className="border-slate-200 text-xs py-1 h-auto text-slate-800 dark:text-slate-200 bg-white dark:bg-neutral-800 hover:bg-slate-50 cursor-pointer shadow-2xs font-semibold"
                      >
                        <Sliders className="w-3.5 h-3.5 mr-1" />
                        Master Dossier Compliance
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-3 text-xs">
                {/* 1. PAN */}
                {(() => {
                  const panDoc = complianceDocs.find((d) => d.subCategory === 'pan_proof');
                  return (
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-secondaryText text-[11px] block">Income Tax PAN Number</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Income Tax Dept
                          </span>
                        </div>
                        <strong className="text-base font-mono font-black text-primaryText tracking-wide">{details.panNumber}</strong>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {panDoc ? (
                          <button
                            type="button"
                            onClick={() => openProofViewer(panDoc)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View Proof
                          </button>
                        ) : canManage ? (
                          <button
                            type="button"
                            onClick={() => handleOpenUploadProofModal('pan_proof', 'Income Tax PAN Card')}
                            className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-lg transition-colors cursor-pointer"
                          >
                            <Upload className="w-3 h-3" />
                            Upload Proof
                          </button>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">No Proof</span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 2. Aadhaar */}
                {(() => {
                  const aadharDoc = complianceDocs.find((d) => d.subCategory === 'aadhar_proof');
                  return (
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-secondaryText text-[11px] block">Aadhaar Identity Number (UIDAI)</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            UIDAI Portal
                          </span>
                        </div>
                        <strong className="text-base font-mono font-black text-primaryText tracking-wide">{details.aadharNumber}</strong>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {aadharDoc ? (
                          <button
                            type="button"
                            onClick={() => openProofViewer(aadharDoc)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View Proof
                          </button>
                        ) : canManage ? (
                          <button
                            type="button"
                            onClick={() => handleOpenUploadProofModal('aadhar_proof', 'Aadhaar Identity Card')}
                            className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-lg transition-colors cursor-pointer"
                          >
                            <Upload className="w-3 h-3" />
                            Upload Proof
                          </button>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">No Proof</span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 3. EPFO UAN */}
                {(() => {
                  const uanDoc = complianceDocs.find((d) => d.subCategory === 'uan_proof');
                  return (
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-secondaryText text-[11px] block">EPFO Universal Account Number (PF UAN)</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 border border-amber-200">
                            EPFO Active
                          </span>
                        </div>
                        <strong className="text-base font-mono font-black text-primaryText tracking-wide">{details.uanNumber}</strong>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {uanDoc ? (
                          <button
                            type="button"
                            onClick={() => openProofViewer(uanDoc)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View Proof
                          </button>
                        ) : canManage ? (
                          <button
                            type="button"
                            onClick={() => handleOpenUploadProofModal('uan_proof', 'EPFO UAN Card / Passbook')}
                            className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-lg transition-colors cursor-pointer"
                          >
                            <Upload className="w-3 h-3" />
                            Upload Proof
                          </button>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">No Proof</span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 4. ESIC */}
                {(() => {
                  const esicDoc = complianceDocs.find((d) => d.subCategory === 'esic_proof');
                  return (
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-secondaryText text-[11px] block">ESIC Insurance IP Number</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200">
                            ESIC Portal
                          </span>
                        </div>
                        <strong className="text-base font-mono font-black text-primaryText tracking-wide">{details.esicNumber}</strong>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {esicDoc ? (
                          <button
                            type="button"
                            onClick={() => openProofViewer(esicDoc)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View Proof
                          </button>
                        ) : canManage ? (
                          <button
                            type="button"
                            onClick={() => handleOpenUploadProofModal('esic_proof', 'ESIC Pehchan Card')}
                            className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 rounded-lg transition-colors cursor-pointer"
                          >
                            <Upload className="w-3 h-3" />
                            Upload Proof
                          </button>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">No Proof</span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 5. Additional KYC Identifications: Driving License, Passport, Voter ID */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  {/* Driving License */}
                  {(() => {
                    const dlDoc = complianceDocs.find((d) => d.subCategory === 'driving_license');
                    return (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
                        <div>
                          <span className="text-secondaryText text-[10px] block font-semibold">Driving License</span>
                          <span className="text-xs font-mono font-bold text-primaryText truncate block">
                            {details.drivingLicense || 'Not Added'}
                          </span>
                        </div>
                        <div className="mt-2 pt-1.5 border-t border-slate-200/60 flex items-center justify-between">
                          {dlDoc ? (
                            <button
                              type="button"
                              onClick={() => openProofViewer(dlDoc)}
                              className="text-[10px] font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" /> Proof
                            </button>
                          ) : canManage ? (
                            <button
                              type="button"
                              onClick={() => handleOpenUploadProofModal('driving_license', 'Driving License')}
                              className="text-[10px] font-medium text-brand-700 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Upload className="w-2.5 h-2.5" /> Upload
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400">—</span>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Passport */}
                  {(() => {
                    const passDoc = complianceDocs.find((d) => d.subCategory === 'passport');
                    return (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
                        <div>
                          <span className="text-secondaryText text-[10px] block font-semibold">Passport Document</span>
                          <span className="text-xs font-mono font-bold text-primaryText truncate block">
                            {details.passportNumber || 'Not Added'}
                          </span>
                        </div>
                        <div className="mt-2 pt-1.5 border-t border-slate-200/60 flex items-center justify-between">
                          {passDoc ? (
                            <button
                              type="button"
                              onClick={() => openProofViewer(passDoc)}
                              className="text-[10px] font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" /> Proof
                            </button>
                          ) : canManage ? (
                            <button
                              type="button"
                              onClick={() => handleOpenUploadProofModal('passport', 'Passport Document')}
                              className="text-[10px] font-medium text-brand-700 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Upload className="w-2.5 h-2.5" /> Upload
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400">—</span>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Voter ID */}
                  {(() => {
                    const voterDoc = complianceDocs.find((d) => d.subCategory === 'voter_id');
                    return (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
                        <div>
                          <span className="text-secondaryText text-[10px] block font-semibold">Voter ID Card</span>
                          <span className="text-xs font-mono font-bold text-primaryText truncate block">
                            {details.voterId || 'Not Added'}
                          </span>
                        </div>
                        <div className="mt-2 pt-1.5 border-t border-slate-200/60 flex items-center justify-between">
                          {voterDoc ? (
                            <button
                              type="button"
                              onClick={() => openProofViewer(voterDoc)}
                              className="text-[10px] font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" /> Proof
                            </button>
                          ) : canManage ? (
                            <button
                              type="button"
                              onClick={() => handleOpenUploadProofModal('voter_id', 'Voter ID Card')}
                              className="text-[10px] font-medium text-brand-700 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Upload className="w-2.5 h-2.5" /> Upload
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400">—</span>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </Card>

            <Card>
              <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <div>
                  <h3 className="text-base font-black text-primaryText">Compliance Applicability Matrix</h3>
                  <p className="text-xs text-secondaryText">Statutory obligations mapped under Indian labor laws</p>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <div>
                    <strong className="text-primaryText block font-bold">Employees' Provident Fund (EPF Act)</strong>
                    <span className="text-secondaryText text-[11px]">12% Employee + 12% Employer Contribution</span>
                  </div>
                  <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    APPLICABLE
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <div>
                    <strong className="text-primaryText block font-bold">Employee State Insurance (ESIC Act)</strong>
                    <span className="text-secondaryText text-[11px]">0.75% Employee + 3.25% Employer</span>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                    details.esicApplicable
                      ? 'text-emerald-600 bg-emerald-50 border-emerald-200'
                      : 'text-slate-500 bg-slate-100 border-slate-200'
                  }`}>
                    {details.esicApplicable ? 'APPLICABLE' : 'NOT APPLICABLE'}
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <div>
                    <strong className="text-primaryText block font-bold">State Professional Tax (PT Act)</strong>
                    <span className="text-secondaryText text-[11px]">Flat ₹200 / Month Gujarat / State Slab</span>
                  </div>
                  <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    APPLICABLE
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <div>
                    <strong className="text-primaryText block font-bold">Corporate Diwali Bonus Fund Reserve</strong>
                    <span className="text-secondaryText text-[11px]">₹2,499 / Month Cumulative Savings Plan</span>
                  </div>
                  <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                    ACTIVE ACCUMULATION
                  </span>
                </div>
              </div>
            </Card>
          </div>

          {/* UPLOADED COMPLIANCE PROOFS & PHOTO GALLERY */}
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600 shadow-2xs">
                  <FileCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-primaryText">Uploaded Statutory & Compliance Proofs</h3>
                  <p className="text-xs text-secondaryText">
                    Photocopies, scanned documents, and official proofs uploaded for {employee.name}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                  {complianceDocs.length} Documents ({complianceDocs.filter((d) => d.verificationStatus === 'verified').length} Verified)
                </span>
                {canManage && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleOpenUploadProofModal('pan_proof')}
                    className="bg-brand-600 hover:bg-brand-700 text-white shadow-2xs cursor-pointer font-bold text-xs"
                  >
                    <Upload className="w-3.5 h-3.5 mr-1.5" />
                    Upload Compliance Proof
                  </Button>
                )}
              </div>
            </div>

            {/* Document Cards Grid */}
            {isLoadingDocs ? (
              <SectionLoader
                minHeight={140}
                text="Loading statutory compliance documents..."
                subtext="Checking PAN, Aadhaar, EPFO and bank records"
              />
            ) : complianceDocs.length === 0 ? (
              <div className="p-10 rounded-2xl border-2 border-dashed border-slate-200 text-center bg-slate-50/50">
                <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-slate-700">No compliance proof documents uploaded yet</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Upload official copies of PAN card, Aadhaar, EPFO passbook, cancelled cheques, or other government identity records.
                </p>
                {canManage && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenUploadProofModal('pan_proof')}
                    className="mt-4 text-xs bg-white text-brand-700 border-brand-200 hover:bg-brand-50 cursor-pointer shadow-2xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    Upload First Proof Document
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {complianceDocs.map((doc) => {
                  const isImg = doc.mimeType?.startsWith('image/') || doc.filePath?.match(/\.(jpg|jpeg|png|webp|gif)$/i);
                  const isPdf = doc.mimeType?.includes('pdf') || doc.filePath?.endsWith('.pdf');
                  const label = SUB_CATEGORY_LABELS[doc.subCategory || ''] || doc.category || 'Compliance Proof';
                  const viewUrl = documentService.getViewUrl(doc.id);

                  return (
                    <div
                      key={doc.id}
                      className="group relative rounded-2xl border border-slate-200 bg-white hover:border-brand-400 hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col"
                    >
                      {/* Thumbnail / Preview Area */}
                      <div
                        onClick={() => openProofViewer(doc)}
                        className="relative h-36 bg-slate-100 flex items-center justify-center cursor-pointer overflow-hidden border-b border-slate-100"
                      >
                        {isImg ? (
                          <img
                            src={viewUrl}
                            alt={doc.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />
                        ) : isPdf ? (
                          <div className="flex flex-col items-center justify-center p-4 text-rose-600">
                            <FileText className="w-10 h-10 mb-1" />
                            <span className="text-[10px] font-bold text-slate-600 tracking-wider">PDF DOCUMENT</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center p-4 text-slate-500">
                            <FileCheck className="w-10 h-10 mb-1" />
                            <span className="text-[10px] font-bold tracking-wider">FILE PROOF</span>
                          </div>
                        )}

                        {/* Hover Overlay */}
                        <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <span className="px-3 py-1.5 rounded-full bg-white text-slate-900 text-xs font-bold shadow-lg flex items-center gap-1.5">
                            <Eye className="w-3.5 h-3.5 text-brand-600" />
                            View Proof
                          </span>
                        </div>

                        {/* Top Category Badge */}
                        <div className="absolute top-2 left-2">
                          <span className="px-2 py-0.5 rounded-md bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold tracking-wide shadow-2xs">
                            {label}
                          </span>
                        </div>
                      </div>

                      {/* Content */}
                      <div className="p-3.5 flex flex-col justify-between grow">
                        <div>
                          <h4
                            className="text-xs font-black text-primaryText line-clamp-1 group-hover:text-brand-600 transition-colors mb-1"
                            title={doc.name}
                          >
                            {doc.name}
                          </h4>

                          <div className="flex items-center gap-2 text-[10px] text-slate-500 mb-2">
                            <span>{(Number(doc.fileSize || 0) / 1024).toFixed(0)} KB</span>
                            <span>•</span>
                            <span>
                              {new Date(doc.createdAt || Date.now()).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                              doc.verificationStatus === 'verified'
                                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                : doc.verificationStatus === 'rejected'
                                ? 'text-rose-700 bg-rose-50 border-rose-200'
                                : 'text-amber-700 bg-amber-50 border-amber-200'
                            }`}
                          >
                            {doc.verificationStatus === 'verified'
                              ? '✓ Verified'
                              : doc.verificationStatus === 'rejected'
                              ? '✕ Rejected'
                              : '⧗ Pending'}
                          </span>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openProofViewer(doc)}
                              title="Inspect Full Screen"
                              className="p-1 rounded-md text-slate-500 hover:text-brand-600 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <a
                              href={documentService.getDownloadUrl(doc.id)}
                              download
                              title="Download Document"
                              className="p-1 rounded-md text-slate-500 hover:text-emerald-600 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => handleDeleteDocument(doc.id)}
                                title="Delete Document"
                                className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 4: JOB & HIERARCHY */}
      {activeTab === 'job' && (
        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-black text-primaryText">Employment, Hierarchy & Shift Rostering</h3>
              <p className="text-xs text-secondaryText">Organizational placement within CMK corporate hierarchy</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="brand">{details.grade} GRADE</Badge>
              {canManage && (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenEditJobModal()}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Job Details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMasterModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Edit in Master Dossier</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {/* 1. Official Department */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-secondaryText text-[11px] block">Official Department</span>
                <strong className="text-primaryText font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>{details.department}</span>
                </strong>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => handleOpenEditJobModal('department')}
                  className="mt-2 text-[10px] font-extrabold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer text-left"
                >
                  Change Department →
                </button>
              )}
            </div>

            {/* 2. Corporate Designation */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-secondaryText text-[11px] block">Corporate Designation</span>
                <strong className="text-primaryText font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  <Briefcase className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>{details.designation}</span>
                </strong>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => handleOpenEditJobModal('designation')}
                  className="mt-2 text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer text-left"
                >
                  Change Designation →
                </button>
              )}
            </div>

            {/* 3. Reporting Manager */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/40 border border-purple-200 dark:border-purple-900/60 shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-secondaryText text-[11px] block">Reporting Manager</span>
                <strong className="text-primaryText font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  <Users className="w-4 h-4 text-purple-600 shrink-0" />
                  <span>{employee.reporting_manager || details.reportingManager}</span>
                </strong>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={handleOpenManagerModal}
                  className="mt-2 text-[10px] font-extrabold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer text-left"
                >
                  Change Reporting Manager →
                </button>
              )}
            </div>

            {/* 4. Assigned Campus / Branch */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-secondaryText text-[11px] block">Assigned Campus / Branch</span>
                <strong className="text-primaryText font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{matchedBranch ? `${matchedBranch.name} (${matchedBranch.code})` : details.branch}</span>
                </strong>
                {matchedBranch?.city && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                    📍 {matchedBranch.city}{matchedBranch.state ? `, ${matchedBranch.state}` : ''}
                  </span>
                )}
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => handleOpenEditJobModal('branch')}
                  className="mt-2 text-[10px] font-extrabold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer text-left"
                >
                  Change Campus / Branch →
                </button>
              )}
            </div>

            {/* 5. Assigned Working Site */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/40 border border-blue-200 dark:border-blue-900/60 shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-secondaryText text-[11px] block">Assigned Working Site</span>
                <strong className="text-primaryText font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>{displayWorkingSite}</span>
                </strong>
                {matchedBranch && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    {(matchedBranch.city || matchedBranch.state) && (
                      <span>📍 {[matchedBranch.city, matchedBranch.state].filter(Boolean).join(', ')}</span>
                    )}
                    {matchedBranch.weeklyOff && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium text-[10px]">
                        Off: {matchedBranch.weeklyOff}
                      </span>
                    )}
                  </div>
                )}
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => handleOpenEditJobModal('workingSite')}
                  className="mt-2 text-[10px] font-extrabold text-[#65A30D] hover:underline cursor-pointer text-left"
                >
                  Change Working Site →
                </button>
              )}
            </div>

            {/* 6. Work Shift Schedule */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/40 border border-emerald-200 dark:border-emerald-900/60 shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-secondaryText text-[11px] block">Work Shift Schedule</span>
                <strong className="text-primaryText font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{employee.shift || details.shift}</span>
                </strong>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={handleOpenShiftModal}
                  className="mt-2 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer text-left"
                >
                  Assign Shift Timing →
                </button>
              )}
            </div>

            {/* 7. Employment Category */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/40 border border-amber-200 dark:border-amber-900/60 shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-secondaryText text-[11px] block">Employment Category</span>
                <strong className="text-primaryText font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {(employee as any)?.master?.employmentCategory ||
                      (employee as any)?.master?.employmentType ||
                      (details as any).employmentType ||
                      (details as any).employmentCategory ||
                      'Full-Time Permanent'}
                  </span>
                </strong>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => handleOpenEditJobModal('category')}
                  className="mt-2 text-[10px] font-extrabold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer text-left"
                >
                  Change Category →
                </button>
              )}
            </div>

            {/* 8. Date of Formal Joining */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-secondaryText text-[11px] block">Date of Formal Joining</span>
                <strong className="text-primaryText font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  <CalendarCheck className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>{details.joiningDate}</span>
                </strong>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => handleOpenEditJobModal('joiningDate')}
                  className="mt-2 text-[10px] font-extrabold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer text-left"
                >
                  Change Joining Date →
                </button>
              )}
            </div>

            {/* 9. System Security Role */}
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/40 border border-indigo-200 dark:border-indigo-900/60 shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-secondaryText text-[11px] block">System Security Role</span>
                <strong className="text-primaryText font-bold text-sm capitalize flex items-center gap-1.5 mt-0.5">
                  <Shield className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>{details.role.replace('_', ' ')}</span>
                </strong>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => handleOpenEditJobModal('role')}
                  className="mt-2 text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer text-left"
                >
                  Change Security Role →
                </button>
              )}
            </div>

            {/* 10. CMK Mobile Punch */}
            <div className={`p-3.5 rounded-2xl border shadow-2xs flex flex-col justify-between transition-all ${
              employee.allowMobilePunch
                ? 'bg-[#F4F9EB] dark:bg-[var(--surface-2)] border-[#D5EFA0] dark:border-[var(--color-border)]'
                : 'bg-slate-50 dark:bg-[var(--surface-2)] border-slate-200 dark:border-[var(--color-border)]'
            }`}>
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-secondaryText text-[11px] block">CMK Mobile Punch</span>
                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider ${
                    employee.allowMobilePunch
                      ? 'bg-[#ECFCCB] text-[#3F6212] dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                  }`}>
                    {employee.allowMobilePunch ? 'Authorized' : 'Restricted'}
                  </span>
                </div>
                <strong className="text-primaryText font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  <Smartphone className={`w-4 h-4 shrink-0 ${
                    employee.allowMobilePunch ? 'text-[#4d7c0f] dark:text-emerald-400' : 'text-slate-400'
                  }`} />
                  <span>{employee.allowMobilePunch ? 'Allowed on CMK' : 'Mobile Punch Disabled'}</span>
                </strong>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                  {employee.allowMobilePunch
                    ? 'Employee can clock in/out from the CMK mobile app.'
                    : 'CMK mobile check-in is restricted and rejected on server.'}
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={handleToggleMobilePunch}
                  disabled={updatingMobilePunch}
                  className={`mt-2.5 text-[10px] font-extrabold flex items-center gap-1 hover:underline cursor-pointer text-left ${
                    employee.allowMobilePunch ? 'text-rose-600 dark:text-rose-400' : 'text-[#65A30D] dark:text-emerald-400'
                  }`}
                >
                  {updatingMobilePunch
                    ? 'Updating permission...'
                    : employee.allowMobilePunch
                    ? 'Revoke Mobile Punch Access ✕'
                    : 'Authorize Mobile Punch Access →'}
                </button>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* TAB 5: CAREER LIFECYCLE & MILESTONES */}
      {activeTab === 'timeline' && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-black text-primaryText">Career Progression & Immutable Lifecycle Trail</h3>
              <p className="text-xs text-secondaryText">Historical log of promotions, merit increments, confirmations, and transfers</p>
            </div>
            <Badge variant="brand">Audit Verified</Badge>
          </div>

          <div className="space-y-4 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200">
            {details.lifecycleEvents.map((evt, idx) => (
              <div key={idx} className="relative pl-8 flex items-start gap-3">
                <div className="absolute left-1.5 top-1 w-4.5 h-4.5 rounded-full bg-brand-500 ring-4 ring-white flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                </div>
                <div className="flex-1 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-xs font-black text-primaryText">{evt.title}</h4>
                    <span className="text-[10px] font-mono font-bold text-slate-500 bg-white px-2 py-0.5 rounded-lg border border-slate-100">
                      {evt.date}
                    </span>
                  </div>
                  <p className="text-xs text-secondaryText leading-relaxed">{evt.description}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* TAB 6: ASSIGNED COMPANY ASSETS */}
      {activeTab === 'assets' && (
        <Card>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="text-base font-black text-primaryText">Assigned Equipment & Access Credentials</h3>
              <p className="text-xs text-secondaryText">Company property entrusted to employee with verified custody records</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={liveAssets && liveAssets.length > 0 ? 'success' : 'neutral'} dot>
                {liveAssets && liveAssets.length > 0
                  ? `${liveAssets.length} Active Asset${liveAssets.length > 1 ? 's' : ''}`
                  : `${details.assets.length} Standard Issues`}
              </Badge>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab('assets')}
                className="text-xs font-bold gap-1.5"
              >
                <Laptop className="w-3.5 h-3.5" />
                Manage In Inventory
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {liveAssets && liveAssets.length > 0 ? (
              liveAssets.map((ast) => (
                <div
                  key={ast.id}
                  className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 hover:border-brand-300 transition-all flex items-center justify-between shadow-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center font-bold shrink-0">
                      <Laptop className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black text-primaryText truncate">{ast.name}</h4>
                      <p className="text-[11px] font-mono text-secondaryText truncate">
                        Tag: {ast.assetCode || 'N/A'} • SN: {ast.serialNumber || 'N/A'}
                      </p>
                      <p className="text-[10px] text-secondaryText mt-0.5">
                        Category: {ast.category} {ast.assignedDate ? `• Assigned: ${ast.assignedDate}` : ''}
                      </p>
                    </div>
                  </div>
                  <Badge variant={ast.status === 'allocated' || ast.status === 'in-use' || ast.status === 'Active' ? 'success' : 'neutral'} dot>
                    {ast.status}
                  </Badge>
                </div>
              ))
            ) : (
              details.assets.map((ast) => (
                <div
                  key={ast.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center font-bold">
                      <Laptop className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-primaryText">{ast.name}</h4>
                      <p className="text-[11px] font-mono text-secondaryText">Tag: {ast.code} • {ast.category}</p>
                      <p className="text-[10px] text-secondaryText mt-0.5">Standard provisioned credentials</p>
                    </div>
                  </div>
                  <Badge variant="success" dot>{ast.status}</Badge>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {/* TAB 7: ID CARD GENERATOR (92x130mm Reference Design) */}
      {activeTab === 'idcard' && (
        <EmployeeIdCardTabView
          employee={employee}
          onClose={() => setActiveDetailTab('salary')}
        />
      )}

      {/* TAB 8: COMPLIANCE & DOSSIER DOCUMENTS */}
      {activeTab === 'documents' && (
        <DocumentsManager
          employeeId={employee.id}
          employeeName={employee.name || employee.employee_code}
          isHrView={true}
        />
      )}

      {/* CHANGE REPORTING MANAGER MODAL */}
      <MasterModal
        isOpen={isManagerModalOpen}
        onClose={() => setIsManagerModalOpen(false)}
        width="md"
        leadIcon={
          <div className="w-10 h-10 rounded-[8px] bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800/60 flex items-center justify-center">
            <Users className="w-5 h-5 stroke-[1.8]" />
          </div>
        }
        title="Change reporting manager"
        description={`${employee.name} · ${employee.employee_code}`}
        hideFooter={true}
      >
        {(() => {
          const managerRoles = ['department_manager', 'hr_manager', 'super_admin'];
          const managersList = allEmployees
            .filter((m) => m.id !== employee.id && m.employee_code !== employee.employee_code)
            .filter((m) => managerRoles.includes(m.role))
            .filter((m) => {
              if (!managerSearchQuery) return true;
              const q = managerSearchQuery.toLowerCase();
              return (
                m.name.toLowerCase().includes(q) ||
                m.employee_code.toLowerCase().includes(q) ||
                m.department.toLowerCase().includes(q) ||
                m.designation.toLowerCase().includes(q)
              );
            });
          const currentManagerName = employee.reporting_manager || '';
          const isManagerChanged = selectedManager && selectedManager.name !== currentManagerName;

          return (
            <div className="flex flex-col -mx-6 sm:-mx-8 -mb-6 sm:-mb-8">
              {/* Current manager indicator */}
              {currentManagerName && (
                <div className="mx-6 mb-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[11px] text-slate-500">Current manager:</span>
                  <span className="text-xs font-semibold text-[#111318]">{currentManagerName}</span>
                </div>
              )}

              {/* Search */}
              <div className="px-6 pb-3 space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <Input
                    placeholder="Search by name, code, or department..."
                    value={managerSearchQuery}
                    onChange={(e) => setManagerSearchQuery(e.target.value)}
                    className="!pl-10 !h-10 !rounded-xl"
                    autoFocus
                  />
                </div>

                {selectedManager && isManagerChanged && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-purple-50 rounded-xl border border-purple-200/60 text-xs">
                    <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span className="text-purple-700">
                      Changing to <strong>{selectedManager.name}</strong> · {selectedManager.designation}
                    </span>
                  </div>
                )}
              </div>

              {/* Divider */}
              <div className="border-t border-[#E8EAEF]" />

              {/* Manager list */}
              <div className="overflow-y-auto max-h-[40vh] px-4 py-2">
                {managersList.length === 0 ? (
                  <div className="py-10 text-center">
                    <Users className="w-10 h-10 mx-auto mb-3 text-slate-200" />
                    <p className="text-sm font-medium text-slate-400">No managers found</p>
                    <p className="text-xs text-slate-400 mt-1">Try a different search term</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {managersList.map((m) => {
                      const isSelected = selectedManager?.id === m.id || selectedManager?.employee_code === m.employee_code;
                      const isCurrent = m.name === currentManagerName;
                      const roleLabel = m.role === 'super_admin' ? 'Admin' : m.role === 'hr_manager' ? 'HR Manager' : 'Dept. Manager';

                      return (
                        <button
                          type="button"
                          key={m.id}
                          onClick={() => setSelectedManager(m)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl cursor-pointer transition-all text-left group ${
                            isSelected
                              ? 'bg-purple-50 ring-1 ring-purple-200'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className={`w-[18px] h-[18px] rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
                            isSelected ? 'border-purple-600 bg-purple-600' : 'border-slate-300 group-hover:border-slate-400'
                          }`}>
                            {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                          </div>

                          <Avatar
                            src={m.avatar}
                            name={m.name}
                            className="w-9 h-9 rounded-full border-2 border-white shadow-sm shrink-0"
                          />

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[#111318] text-xs truncate">{m.name}</span>
                              {isCurrent && (
                                <Badge variant="success" className="!text-[9px] !px-1.5 !py-0">Current</Badge>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {m.employee_code} · {m.department} · {m.designation}
                            </div>
                          </div>

                          <div className="text-right shrink-0 space-y-1">
                            <Badge variant="purple" className="!text-[9px] !px-2 !py-0.5">
                              {roleLabel}
                            </Badge>
                            <div className="text-[10px] text-slate-400">{m.branch}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-[#E8EAEF] flex items-center justify-between gap-3 rounded-b-[28px]">
                <span className="text-[11px] text-slate-400">
                  {managersList.length} manager{managersList.length !== 1 ? 's' : ''} available
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => setIsManagerModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="dark"
                    size="md"
                    disabled={!selectedManager || isUpdatingManager || !isManagerChanged}
                    onClick={handleSaveManager}
                  >
                    {isUpdatingManager ? 'Saving...' : 'Update Manager'}
                  </Button>
                </div>
              </div>
            </div>
          );
        })()}
      </MasterModal>

      {/* ASSIGN SHIFT TIMING MODAL */}
      {isShiftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 bg-gradient-to-r from-slate-900 to-emerald-950 text-white shrink-0 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1 rounded-lg bg-emerald-500/20 text-emerald-300">
                    <Clock className="w-4 h-4" />
                  </span>
                  <h3 className="text-base font-black tracking-tight">Assign Shift Timing</h3>
                </div>
                <p className="text-xs text-emerald-200 mt-0.5">
                  Select official shift roster schedule for {employee.name}
                </p>
              </div>
              <button
                onClick={() => setIsShiftModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100 bg-slate-50 shrink-0 flex items-center justify-between text-xs">
              <span className="text-slate-600">
                Current Shift: <strong>{employee.shift || 'Not Assigned'}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsShiftModalOpen(false);
                  setActiveTab('shifts');
                }}
                className="text-[11px] font-bold text-brand-600 hover:underline cursor-pointer"
              >
                Manage All Shifts →
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5 grow">
              {shifts.map((s) => {
                const isSelected = selectedShiftItem?.id === s.id || selectedShiftItem?.code === s.code;
                return (
                  <div
                    key={s.id}
                    onClick={() => setSelectedShiftItem(s)}
                    className={`p-3 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-emerald-50/70 border-emerald-400 shadow-2xs'
                        : 'bg-white hover:bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="shiftOption"
                          checked={isSelected}
                          onChange={() => setSelectedShiftItem(s)}
                          className="text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span className="inline-flex items-center justify-center font-black px-2.5 py-1 rounded-lg border text-xs tracking-wider bg-slate-900 text-white border-slate-700 shadow-2xs">
                          {s.code}
                        </span>
                        <div>
                          <h4 className="text-xs font-black text-primaryText">
                            {s.name}
                          </h4>
                          <span className="text-[10px] text-secondaryText">
                            Biometric duration: <strong>{s.workingHours} hrs</strong>
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 font-medium block">
                          Cutoff limit
                        </span>
                        <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60">
                          {s.cutoffTime}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                      <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                        <Clock className="w-3 h-3" />
                        <span>In: {s.inTime}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-blue-700 font-semibold">
                        <Clock className="w-3 h-3" />
                        <span>Out: {s.outTime}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 shrink-0 flex items-center justify-between">
              <span className="text-xs text-secondaryText">
                Shift assignment directly regulates biometric punch rules.
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setIsShiftModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  disabled={!selectedShiftItem || isUpdatingShift}
                  onClick={handleSaveShift}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {isUpdatingShift ? 'Saving...' : 'Confirm & Assign Shift'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT KYC & TAX IDENTIFICATION MODAL */}
      {isEditKycModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center text-emerald-400 border border-white/10 shadow-2xs">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight">Edit Government KYC & Tax IDs</h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Statutory registrations for {employee.name} ({employee.employee_code})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditKycModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveKyc} className="flex flex-col grow overflow-hidden">
              <div className="p-6 overflow-y-auto space-y-4 grow">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* PAN */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Income Tax PAN Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={kycFormData.panNumber}
                      onChange={(e) => setKycFormData({ ...kycFormData, panNumber: e.target.value.toUpperCase() })}
                      placeholder="e.g. ABCDE1234F"
                      maxLength={10}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold tracking-wider uppercase focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-hidden transition-all"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">10-character alphanumeric PAN</span>
                  </div>

                  {/* Aadhaar */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Aadhaar Identity Number (UIDAI) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={kycFormData.aadharNumber}
                      onChange={(e) => setKycFormData({ ...kycFormData, aadharNumber: e.target.value })}
                      placeholder="e.g. 1234 5678 9012"
                      maxLength={14}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold tracking-wider focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-hidden transition-all"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">12-digit Indian National Aadhaar Number</span>
                  </div>

                  {/* EPFO UAN */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      EPFO Universal Account Number (PF UAN)
                    </label>
                    <input
                      type="text"
                      value={kycFormData.uanNumber}
                      onChange={(e) => setKycFormData({ ...kycFormData, uanNumber: e.target.value })}
                      placeholder="e.g. 101294829100"
                      maxLength={12}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold tracking-wider focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-hidden transition-all"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">12-digit EPFO Provident Fund UAN</span>
                  </div>

                  {/* ESIC */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ESIC Insurance IP Number
                    </label>
                    <input
                      type="text"
                      value={kycFormData.esicNumber}
                      onChange={(e) => setKycFormData({ ...kycFormData, esicNumber: e.target.value })}
                      placeholder="e.g. 31298492019001"
                      maxLength={17}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold tracking-wider focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-hidden transition-all"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">17 or 10-digit ESIC insured person number</span>
                  </div>

                  {/* Driving License */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Driving License Number
                    </label>
                    <input
                      type="text"
                      value={kycFormData.drivingLicense}
                      onChange={(e) => setKycFormData({ ...kycFormData, drivingLicense: e.target.value.toUpperCase() })}
                      placeholder="e.g. GJ05 20180012345"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-semibold uppercase focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-hidden transition-all"
                    />
                  </div>

                  {/* Passport */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Passport Number
                    </label>
                    <input
                      type="text"
                      value={kycFormData.passportNumber}
                      onChange={(e) => setKycFormData({ ...kycFormData, passportNumber: e.target.value.toUpperCase() })}
                      placeholder="e.g. Z1234567"
                      maxLength={10}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-semibold uppercase focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-hidden transition-all"
                    />
                  </div>

                  {/* Voter ID */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Election Voter ID Card (EPIC)
                    </label>
                    <input
                      type="text"
                      value={kycFormData.voterId}
                      onChange={(e) => setKycFormData({ ...kycFormData, voterId: e.target.value.toUpperCase() })}
                      placeholder="e.g. ABC1234567"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-semibold uppercase focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-hidden transition-all"
                    />
                  </div>

                  {/* Overall KYC Verification Status */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      KYC Verification Status
                    </label>
                    <select
                      value={kycFormData.kycStatus}
                      onChange={(e) => setKycFormData({ ...kycFormData, kycStatus: e.target.value as any })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-hidden transition-all cursor-pointer"
                    >
                      <option value="pending">Pending Verification (Under Review)</option>
                      <option value="verified">Verified (All Compliances Cleared)</option>
                      <option value="rejected">Rejected (Requires Correction)</option>
                    </select>
                    <span className="text-[10px] text-slate-400 mt-1 block">Audit verification status for this personnel</span>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-slate-200 bg-slate-50 shrink-0 flex items-center justify-between">
                <span className="text-xs text-secondaryText">
                  Updates will immediately reflect in payroll calculation & statutory reports.
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => setIsEditKycModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={isUpdatingKyc}
                    className="bg-brand-600 hover:bg-brand-700 text-white font-bold"
                  >
                    {isUpdatingKyc ? 'Saving...' : 'Save & Update KYC IDs'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPLOAD COMPLIANCE PROOF MODAL */}
      {isUploadProofModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center text-brand-400 border border-white/10 shadow-2xs">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight">Upload Compliance Proof</h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Statutory & proof document for {employee.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadProofModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleUploadProofSubmit} className="flex flex-col grow overflow-hidden">
              <div className="p-6 overflow-y-auto space-y-4 grow">
                {/* Proof Type Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Document Category / Proof Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={uploadSubCategory}
                    onChange={(e) => {
                      setUploadSubCategory(e.target.value);
                      setUploadDocTitle(SUB_CATEGORY_LABELS[e.target.value] || '');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-hidden transition-all cursor-pointer"
                  >
                    <option value="pan_proof">Income Tax PAN Card Photocopy / e-PAN</option>
                    <option value="aadhar_proof">Aadhaar Identity Card (Front & Back)</option>
                    <option value="uan_proof">EPFO UAN Card / PF Passbook</option>
                    <option value="esic_proof">ESIC Pehchan Card / e-Pehchan</option>
                    <option value="driving_license">Driving License</option>
                    <option value="passport">Passport Document</option>
                    <option value="voter_id">Election Voter ID Card</option>
                    <option value="bank_cheque">Cancelled Cheque / Bank Passbook Copy</option>
                    <option value="other_compliance">Other Statutory Compliance Document</option>
                  </select>
                </div>

                {/* Document Title */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Document Title / Label <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={uploadDocTitle}
                    onChange={(e) => setUploadDocTitle(e.target.value)}
                    placeholder="e.g. PAN Card Copy"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-hidden transition-all"
                  />
                </div>

                {/* File Dropzone */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Select File (JPG, PNG, WEBP, PDF) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative border-2 border-dashed border-slate-200 hover:border-brand-400 rounded-2xl p-5 text-center bg-slate-50/50 hover:bg-slate-50 transition-all cursor-pointer">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      onChange={handleProofFileChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    {selectedProofFile ? (
                      <div className="flex flex-col items-center">
                        {proofPreviewUrl ? (
                          <div className="relative mb-3">
                            <img
                              src={proofPreviewUrl}
                              alt="Selected Preview"
                              className="w-24 h-24 object-cover rounded-xl border border-slate-200 shadow-xs"
                            />
                            <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">
                              Photo
                            </span>
                          </div>
                        ) : (
                          <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-2 border border-rose-100">
                            <FileText className="w-8 h-8" />
                          </div>
                        )}
                        <p className="text-xs font-bold text-primaryText truncate max-w-xs">{selectedProofFile.name}</p>
                        <p className="text-[11px] text-slate-500">{(selectedProofFile.size / 1024).toFixed(1)} KB • Click or drop to replace</p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center py-2">
                        <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mb-2 border border-brand-100">
                          <Upload className="w-6 h-6" />
                        </div>
                        <p className="text-xs font-bold text-slate-700">Click to choose or drag & drop proof file</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">High-resolution image (JPG, PNG, WEBP) or PDF up to 10MB</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-slate-200 bg-slate-50 shrink-0 flex items-center justify-between">
                <span className="text-xs text-secondaryText">
                  Document will be securely encrypted & linked to employee record.
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => setIsUploadProofModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={!selectedProofFile || isUploadingProof}
                    className="bg-brand-600 hover:bg-brand-700 text-white font-bold"
                  >
                    {isUploadingProof ? 'Uploading...' : 'Confirm & Upload Proof'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* HIGH-RESOLUTION INTERACTIVE PROOF VIEWER / LIGHTBOX */}
      {viewingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-slate-900 rounded-3xl shadow-2xl border border-slate-700/80 w-full max-w-4xl h-[92vh] flex flex-col overflow-hidden text-white animate-in zoom-in-95 duration-200">
            {/* Top Toolbar */}
            <div className="px-5 py-3.5 bg-slate-800/90 border-b border-slate-700 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-700/60 flex items-center justify-center text-brand-400 border border-slate-600/50">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold truncate tracking-tight" title={viewingDoc.name}>
                    {viewingDoc.name}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                    <span className="px-1.5 py-0.2 rounded bg-slate-700 text-slate-300 font-semibold text-[10px]">
                      {SUB_CATEGORY_LABELS[viewingDoc.subCategory || ''] || 'Compliance Proof'}
                    </span>
                    <span>•</span>
                    <span>{(Number(viewingDoc.fileSize || 0) / 1024).toFixed(0)} KB</span>
                    <span>•</span>
                    <span
                      className={`font-bold ${
                        viewingDoc.verificationStatus === 'verified'
                          ? 'text-emerald-400'
                          : viewingDoc.verificationStatus === 'rejected'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {viewingDoc.verificationStatus === 'verified'
                        ? '✓ Verified'
                        : viewingDoc.verificationStatus === 'rejected'
                        ? '✕ Rejected'
                        : '⧗ Pending Review'}
                    </span>
                  </div>
                </div>
              </div>

              {/* View / Zoom Controls & Actions */}
              <div className="flex items-center gap-2">
                {/* Zoom Controls */}
                <div className="flex items-center bg-slate-700/70 rounded-xl p-1 border border-slate-600/60 text-xs">
                  <button
                    type="button"
                    onClick={() => setViewerZoom((z) => Math.max(0.5, z - 0.25))}
                    title="Zoom Out"
                    className="p-1.5 rounded-lg hover:bg-slate-600 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="px-2 font-mono text-[11px] font-bold text-slate-300 select-none">
                    {Math.round(viewerZoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewerZoom((z) => Math.min(3, z + 0.25))}
                    title="Zoom In"
                    className="p-1.5 rounded-lg hover:bg-slate-600 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewerRotation((r) => (r + 90) % 360)}
                    title="Rotate 90°"
                    className="p-1.5 rounded-lg hover:bg-slate-600 text-slate-300 hover:text-white transition-colors cursor-pointer ml-0.5 border-l border-slate-600"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                </div>

                {/* Download */}
                <a
                  href={documentService.getDownloadUrl(viewingDoc.id)}
                  download
                  className="p-2 rounded-xl bg-slate-700/70 hover:bg-slate-600 border border-slate-600/60 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  title="Download File"
                >
                  <Download className="w-4 h-4" />
                </a>

                {/* Close */}
                <button
                  type="button"
                  onClick={() => setViewingDoc(null)}
                  className="p-2 rounded-xl bg-slate-700/70 hover:bg-rose-600/80 border border-slate-600/60 text-slate-300 hover:text-white transition-colors cursor-pointer ml-1"
                  title="Close Viewer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Viewer Canvas Area */}
            <div className="grow bg-slate-950 p-4 overflow-auto flex items-center justify-center relative select-none">
              {viewingDoc.mimeType?.startsWith('image/') || viewingDoc.filePath?.match(/\.(jpg|jpeg|png|webp|gif)$/i) ? (
                <div
                  className="transition-transform duration-200 ease-out origin-center"
                  style={{
                    transform: `scale(${viewerZoom}) rotate(${viewerRotation}deg)`,
                  }}
                >
                  <img
                    src={documentService.getViewUrl(viewingDoc.id)}
                    alt={viewingDoc.name}
                    className="max-w-[75vw] max-h-[65vh] object-contain rounded-lg shadow-2xl pointer-events-none"
                  />
                </div>
              ) : viewingDoc.mimeType?.includes('pdf') || viewingDoc.filePath?.endsWith('.pdf') ? (
                <div className="w-full h-full flex flex-col items-center">
                  <iframe
                    src={documentService.getViewUrl(viewingDoc.id)}
                    title={viewingDoc.name}
                    className="w-full h-full rounded-xl border border-slate-800 bg-white"
                  />
                </div>
              ) : (
                <div className="text-center p-8">
                  <FileText className="w-16 h-16 text-slate-500 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-slate-300">Preview not directly available in viewer</p>
                  <a
                    href={documentService.getDownloadUrl(viewingDoc.id)}
                    download
                    className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download to View Document
                  </a>
                </div>
              )}
            </div>

            {/* Bottom Actions Bar (HR Verification Controls) */}
            <div className="px-5 py-3.5 bg-slate-800/90 border-t border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-slate-400">
                Uploaded for employee <strong className="text-white">{employee.name}</strong> • Document ID:{' '}
                <span className="font-mono text-slate-300">{viewingDoc.id.slice(0, 8)}...</span>
              </div>

              {canManage && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isVerifyingDoc || viewingDoc.verificationStatus === 'rejected'}
                    onClick={() => handleVerifyDocument(viewingDoc.id, 'rejected')}
                    className="px-3 py-1.5 rounded-xl border border-rose-500/50 text-rose-400 hover:bg-rose-500/10 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <FileX className="w-3.5 h-3.5" />
                    Reject Proof
                  </button>

                  <button
                    type="button"
                    disabled={isVerifyingDoc || viewingDoc.verificationStatus === 'verified'}
                    onClick={() => handleVerifyDocument(viewingDoc.id, 'verified')}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                  >
                    <FileCheck className="w-3.5 h-3.5" />
                    Verify & Approve Proof
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteDocument(viewingDoc.id)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer ml-1"
                    title="Delete Proof"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reset Employee Password Modal */}
      <ResetPasswordModal
        isOpen={isResetPasswordModalOpen}
        onClose={() => setIsResetPasswordModalOpen(false)}
        employee={employee}
      />

      {/* Comprehensive 8-Section Master Dossier Modal */}
      {isMasterModalOpen && (
        <EmployeeMasterModal
          isOpen={isMasterModalOpen}
          onClose={() => setIsMasterModalOpen(false)}
          employeeIdOrCode={employee.employee_code || employee.id}
          initialEmployee={employee}
          isHrView={canManage}
          onSaved={handleMasterSaved}
        />
      )}

      {/* Interactive Avatar Crop & Arrange Modal */}
      {isAvatarCropOpen && (
        <AvatarCropModal
          isOpen={isAvatarCropOpen}
          imageSrc={cropAvatarSrc}
          userName={employee.name}
          onClose={() => setIsAvatarCropOpen(false)}
          onApply={handleApplyCroppedAvatar}
        />
      )}

      {/* Edit Job & Organizational Hierarchy Modal */}
      {isEditJobModalOpen && (
        <EditJobHierarchyModal
          isOpen={isEditJobModalOpen}
          onClose={() => setIsEditJobModalOpen(false)}
          employee={employee}
          initialFocusField={jobModalFocusField}
          onSuccess={(updated) => {
            setEmployee(updated);
            setSelectedEmployee(updated);
          }}
        />
      )}

      {/* Confirm Probation Modal */}
      {isConfirmProbationOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-neutral-900 dark:text-white text-sm">Confirm Probation</h3>
                  <p className="text-[11px] text-neutral-500">{employee.name} ({details.employeeCode})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsConfirmProbationOpen(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-neutral-600 dark:text-neutral-300 space-y-2 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 rounded-xl border border-emerald-200/60 dark:border-emerald-800/40">
              <p className="font-semibold text-emerald-800 dark:text-emerald-200">
                Confirmation benefits & policy actions:
              </p>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-emerald-900/80 dark:text-emerald-300/80">
                <li>Employment type transitions to <strong>Permanent</strong></li>
                <li>Probation status changes to <strong>Confirmed</strong></li>
                <li>Leave entitlement unlocked: <strong>18 days allocated</strong></li>
                <li>Enables generating official <strong>Confirmation Letter</strong></li>
              </ul>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Evaluation Notes / Remarks (Optional)
              </label>
              <textarea
                rows={2}
                value={confirmNotes}
                onChange={(e) => setConfirmNotes(e.target.value)}
                placeholder="Specify probation review observations..."
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-900 dark:text-neutral-100 outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setIsConfirmProbationOpen(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isConfirmingProbation}
                onClick={handleConfirmProbation}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isConfirmingProbation ? 'Confirming...' : 'Confirm Employment'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extend Probation Modal */}
      {isExtendProbationOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <CalendarPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-neutral-900 dark:text-white text-sm">Extend Probation Period</h3>
                  <p className="text-[11px] text-neutral-500">{employee.name} ({details.employeeCode})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExtendProbationOpen(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Extension Duration
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setExtendMonths(m)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      extendMonths === m
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    +{m} Month{m > 1 ? 's' : ''}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Reason for Extension <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={extendReason}
                onChange={(e) => setExtendReason(e.target.value)}
                placeholder="Specify performance or evaluation criteria requiring extension..."
                className="w-full px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-900 dark:text-neutral-100 outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setIsExtendProbationOpen(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isExtendingProbation || !extendReason.trim()}
                onClick={handleExtendProbation}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isExtendingProbation ? 'Extending...' : `Extend by ${extendMonths} Mo`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Letter Wizard Modal */}
      {letterModal.isOpen && (
        <LetterWizardModal
          isOpen={letterModal.isOpen}
          onClose={() => setLetterModal({ isOpen: false, type: 'appointment' })}
          type={letterModal.type}
          employeeId={employee.id}
          candidateName={employee.name}
          onSuccess={() => {
            refreshEmployees();
          }}
        />
      )}
    </div>
  );
};
