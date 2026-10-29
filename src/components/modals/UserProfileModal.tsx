import React, { useState, useEffect, useRef } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Clock,
  Lock,
  CheckCircle2,
  Sparkles,
  Camera,
  Upload,
  HeartHandshake,
  Save,
  Crop,
  IdCard,
  Key,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  Copy,
  Check,
  UserCheck,
} from 'lucide-react';
import { MasterModal } from '../common/MasterModal';
import { EmployeeMasterModal } from './EmployeeMasterModal';
import { AvatarCropModal } from './AvatarCropModal';
import { ModalLoader, ButtonLoader } from '../common/Loader';
import { cn } from '@/lib/utils';
import { authService, resolveAvatarUrl, getEffectiveAvatar } from '../../services/api';
import { getDiffPayload } from '../../utils/partialUpdate';

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
];

export const UserProfileModal: React.FC = () => {
  const { currentUser, modalState, setModalState, updateCurrentUserData, changePassword, showToast, setActiveTab } = useHRMS();

  const isOpen = modalState.viewProfile;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    avatar: '',
    address: 'Near Plant Works, Ring Road',
    emergencyContactName: 'Family Contact',
    emergencyContactPhone: '+91 98000 12345',
  });

  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [activeSection, setActiveSection] = useState<'basic' | 'official' | 'security'>('basic');
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [originalSnapshot, setOriginalSnapshot] = useState<any>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [showMasterModal, setShowMasterModal] = useState(false);

  // Password Change State
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Profile Picture Cropper / Arranger States
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string>('');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyEmail = () => {
    if (currentUser?.email) {
      navigator.clipboard.writeText(currentUser.email);
      setCopiedEmail(true);
      showToast('Email address copied to clipboard');
      setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  const handleCopyCode = () => {
    const code = currentUser?.employeeCode || 'DIR-111';
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    showToast('Employee Code copied to clipboard');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Automatically fetch fresh user profile from backend on modal open
  useEffect(() => {
    if (!isOpen || !currentUser) return;

    let isMounted = true;
    setIsLoadingProfile(true);

    authService
      .getProfile()
      .then((res) => {
        if (!isMounted) return;
        const u = res?.success && res.data ? res.data : currentUser;
        const initialForm = {
          name: u.name || '',
          phone: u.phone || '',
          avatar: getEffectiveAvatar(u.avatar, (u as any)?.facePhotoUrl) || u.avatar || AVATAR_PRESETS[0],
          address: u.address || 'Near Plant Works, Ring Road',
          emergencyContactName: u.emergencyContactName || 'Family Contact',
          emergencyContactPhone: u.emergencyContactPhone || '+91 98000 12345',
        };
        setFormData(initialForm);
        setOriginalSnapshot(initialForm);
      })
      .catch(() => {
        if (!isMounted) return;
        const initialForm = {
          name: currentUser.name || '',
          phone: currentUser.phone || '',
          avatar: getEffectiveAvatar(currentUser.avatar, (currentUser as any)?.facePhotoUrl) || currentUser.avatar || AVATAR_PRESETS[0],
          address: currentUser.address || 'Near Plant Works, Ring Road',
          emergencyContactName: currentUser.emergencyContactName || 'Family Contact',
          emergencyContactPhone: currentUser.emergencyContactPhone || '+91 98000 12345',
        };
        setFormData(initialForm);
        setOriginalSnapshot(initialForm);
      })
      .finally(() => {
        if (isMounted) setIsLoadingProfile(false);
      });

    setShowAvatarPicker(false);
    setActiveSection(modalState.profileTab || 'basic');
    setUploadSuccess(false);
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPasswordError(null);
    setPasswordSuccess(false);

    return () => {
      isMounted = false;
    };
  }, [currentUser?.id, isOpen, modalState.profileTab]);

  if (!isOpen) return null;

  const handleClose = () => {
    setModalState((prev) => ({ ...prev, viewProfile: false }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setCropImageSrc(dataUrl);
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleOpenCropperForCurrentAvatar = () => {
    const currentSrc = formData.avatar || getEffectiveAvatar(currentUser.avatar, (currentUser as any)?.facePhotoUrl) || AVATAR_PRESETS[0];
    setCropImageSrc(resolveAvatarUrl(currentSrc));
    setShowCropModal(true);
  };

  const handleCroppedAvatarApply = (croppedDataUrl: string) => {
    setFormData((prev) => ({ ...prev, avatar: croppedDataUrl }));
    setUploadSuccess(true);
    setShowAvatarPicker(false);
    setTimeout(() => setUploadSuccess(false), 3500);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const currentValues = {
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      avatar: formData.avatar,
      address: formData.address,
      emergencyContactName: formData.emergencyContactName,
      emergencyContactPhone: formData.emergencyContactPhone,
    };

    // Calculate diff against original database snapshot: send ONLY modified fields
    const diffPayload = originalSnapshot
      ? getDiffPayload(currentValues, originalSnapshot)
      : currentValues;

    if (Object.keys(diffPayload).length === 0) {
      showToast('ℹ️ No profile changes detected to save');
      handleClose();
      return;
    }

    setIsSaving(true);
    try {
      await updateCurrentUserData(diffPayload);
      setOriginalSnapshot((prev: any) => ({ ...prev, ...diffPayload }));
      showToast('✅ Profile updated successfully');
      handleClose();
    } catch (err: any) {
      console.error('Failed to save user profile:', err);
      showToast(err?.message || 'Failed to save profile changes');
    } finally {
      setIsSaving(false);
    }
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
      } else {
        setPasswordError(res.message || 'Failed to update password.');
      }
    } catch (err: any) {
      setPasswordError(err.message || 'An error occurred while updating your password.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png, image/jpeg, image/webp"
        className="hidden"
        onChange={handleImageUpload}
      />

      <MasterModal
        isOpen={isOpen}
        onClose={handleClose}
        width="lg"
        leadIcon={
          <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
            <User className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
          </div>
        }
        title="Personal Workforce Profile"
        description="View your company employment records and update your personal contact info"
        subNavigation={
          <div className="px-6 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveSection('basic')}
                className={cn(
                  'h-8 px-3 rounded-[6px] text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer',
                  activeSection === 'basic'
                    ? 'bg-[#18191E] text-white shadow-xs'
                    : 'bg-[#F4F3ED] dark:bg-[#1A1C22] text-[#4F525B] dark:text-zinc-300 hover:bg-[#ECEAE2] border border-[#E5E3DC] dark:border-[#282A33]'
                )}
              >
                <User className="w-3.5 h-3.5" />
                <span>Basic Info (Editable)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('official')}
                className={cn(
                  'h-8 px-3 rounded-[6px] text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer',
                  activeSection === 'official'
                    ? 'bg-[#18191E] text-white shadow-xs'
                    : 'bg-[#F4F3ED] dark:bg-[#1A1C22] text-[#4F525B] dark:text-zinc-300 hover:bg-[#ECEAE2] border border-[#E5E3DC] dark:border-[#282A33]'
                )}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Official Records (Read Only)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSection('security');
                  setPasswordError(null);
                  setPasswordSuccess(false);
                }}
                className={cn(
                  'h-8 px-3 rounded-[6px] text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer',
                  activeSection === 'security'
                    ? 'bg-[#18191E] text-white shadow-xs'
                    : 'bg-[#F4F3ED] dark:bg-[#1A1C22] text-[#4F525B] dark:text-zinc-300 hover:bg-[#ECEAE2] border border-[#E5E3DC] dark:border-[#282A33]'
                )}
              >
                <Key className="w-3.5 h-3.5" />
                <span>Security & Password</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                handleClose();
                setActiveTab('my_master_profile');
              }}
              className="h-8 px-3 rounded-[6px] bg-white dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33] hover:bg-[#FAF9F5] text-xs font-semibold text-[#18191E] dark:text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <IdCard className="w-3.5 h-3.5 text-[#18191E] dark:text-white" />
              <span>Edit Full Master Dossier (8 Sec) ↗</span>
            </button>
          </div>
        }
        footerLeft={
          <span className="text-xs text-[#6E7079] dark:text-[#9DA0AB]">
            Employee Code: <strong className="text-[#18191E] dark:text-white font-mono">{currentUser.employeeCode || 'DIR-111'}</strong>
          </span>
        }
        footerRight={
          <>
            <button
              type="button"
              onClick={handleClose}
              disabled={isSaving}
              className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            {activeSection === 'basic' && (
              <button
                type="button"
                onClick={() => handleSubmit()}
                disabled={isSaving}
                className="h-10 px-5 rounded-[8px] bg-[#18191E] hover:bg-[#2A2B33] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                {isSaving ? (
                  <ButtonLoader text="Saving Changes..." />
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Basic Info</span>
                  </>
                )}
              </button>
            )}
            {activeSection === 'security' && !passwordSuccess && (
              <button
                type="button"
                onClick={() => handleChangePassword()}
                disabled={isChangingPassword}
                className="h-10 px-5 rounded-[8px] bg-[#18191E] hover:bg-[#2A2B33] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                {isChangingPassword ? (
                  <ButtonLoader text="Updating Password..." />
                ) : (
                  <>
                    <Key className="w-3.5 h-3.5" />
                    <span>Update Password</span>
                  </>
                )}
              </button>
            )}
          </>
        }
      >
        <div className="space-y-4 text-xs">
          {/* Avatar & Hero Identity */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33] flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5 shadow-2xs">
            {/* Avatar with Camera Overlay & Direct Click to Arrange */}
            <div className="relative group shrink-0">
              <div
                onClick={handleOpenCropperForCurrentAvatar}
                className="w-20 h-20 rounded-full overflow-hidden shadow-md ring-2 ring-slate-200 dark:ring-zinc-800 ring-offset-[3px] ring-offset-white dark:ring-offset-zinc-700 bg-slate-200 dark:bg-zinc-800 cursor-pointer relative"
                title="Click to reposition & arrange your photo"
              >
                <img
                  src={resolveAvatarUrl(formData.avatar || getEffectiveAvatar(currentUser.avatar, (currentUser as any)?.facePhotoUrl))}
                  alt={currentUser.name}
                  className="block w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                    const fallback = (e.currentTarget as HTMLElement).nextElementSibling as HTMLElement;
                    if (fallback) fallback.style.display = 'flex';
                  }}
                />
                <div className="hidden w-full h-full bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-bold text-lg items-center justify-center select-none uppercase">
                  {currentUser.name ? currentUser.name.split(' ').map((n) => n[0]).slice(0, 2).join('') : 'U'}
                </div>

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
                <h3 className="text-base font-bold text-[#18191E] dark:text-white truncate">{currentUser.name}</h3>
                <span className="text-[10px] font-mono font-bold bg-white dark:bg-[#121316] px-1.5 py-0.2 rounded border border-[#E5E3DC] dark:border-[#282A33] text-[#4F525B] dark:text-zinc-300">
                  #{currentUser.employeeCode || 'DIR-111'}
                </span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-[4px] bg-[#18191E] text-white tracking-wide">
                  {currentUser.role.replace('_', ' ')}
                </span>
              </div>

              <p className="text-xs text-[#6E7079] dark:text-[#9DA0AB] font-medium mt-0.5">
                {currentUser.designation || 'Corporate Staff'} •{' '}
                <strong className="text-[#18191E] dark:text-zinc-200">{currentUser.department || 'CMK India'}</strong>
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mt-2 text-[11px] text-[#6E7079]">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#8A8C94]" />
                  {currentUser.branch || 'Head Office'}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#8A8C94]" />
                  {currentUser.shift ? currentUser.shift.split('(')[0].trim() : 'General Shift'}
                </span>
              </div>

              {/* Action Buttons for Avatar */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-3">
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
                  className="h-8 px-2.5 text-[#6E7079] hover:text-[#18191E] text-xs font-semibold rounded-[8px] hover:bg-[#ECEAE2] transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  <span>Choose Preset</span>
                </button>

                {uploadSuccess && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-[6px] animate-in fade-in">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Cropped & Arranged
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* AVATAR GALLERY DRAWER */}
          {showAvatarPicker && (
            <div className="p-3 bg-white dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33] rounded-[8px]">
              <p className="text-[11px] font-bold text-[#6E7079] mb-2">Select an avatar preset:</p>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {AVATAR_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, avatar: preset }));
                      setShowAvatarPicker(false);
                    }}
                    className={cn(
                      'relative shrink-0 rounded-[6px] overflow-hidden border-2 transition-all aspect-square',
                      formData.avatar === preset ? 'border-[#18191E] scale-105' : 'border-[#E5E3DC]'
                    )}
                  >
                    <img src={preset} alt="Preset avatar" className="w-9 h-9 object-cover aspect-square" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Form Content */}
          {activeSection === 'basic' ? (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {isLoadingProfile && (
                <ModalLoader
                  text="Fetching latest profile information from database..."
                  subtext="Synchronizing verified account records"
                />
              )}
              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                  Full Display Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-white dark:bg-[#16171B] text-xs pl-9 pr-3.5 h-10 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] focus:border-[#18191E] outline-none font-medium transition-colors"
                  />
                </div>
              </div>

              {/* Phone & Work Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                    Contact Phone / Mobile <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                      placeholder="+91 98765 43210"
                      className="w-full bg-white dark:bg-[#16171B] text-xs pl-9 pr-3.5 h-10 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] focus:border-[#18191E] outline-none font-medium transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200">
                      Work Email Address
                    </label>
                    <span className="text-[10px] font-bold text-[#8A8C94] flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" />
                      Locked
                    </span>
                  </div>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      disabled
                      readOnly
                      value={currentUser.email}
                      className="w-full bg-[#F4F3ED] dark:bg-[#1A1C22] text-[#6E7079] cursor-not-allowed text-xs pl-9 pr-3.5 h-10 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] outline-none font-medium select-none"
                    />
                  </div>
                </div>
              </div>

              {/* Residential Address */}
              <div>
                <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                  Residential / Local Address
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#8A8C94] absolute left-3 top-3" />
                  <textarea
                    rows={2}
                    value={formData.address}
                    onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                    placeholder="Enter current residential address..."
                    className="w-full bg-white dark:bg-[#16171B] text-xs pl-9 pr-3.5 py-2.5 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] focus:border-[#18191E] outline-none font-medium transition-colors resize-none"
                  />
                </div>
              </div>

              {/* Emergency Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                    Emergency Contact Name
                  </label>
                  <div className="relative">
                    <HeartHandshake className="w-4 h-4 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={formData.emergencyContactName}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, emergencyContactName: e.target.value }))
                      }
                      placeholder="e.g. Spouse / Parent"
                      className="w-full bg-white dark:bg-[#16171B] text-xs pl-9 pr-3.5 h-10 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] focus:border-[#18191E] outline-none font-medium transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                    Emergency Phone
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={formData.emergencyContactPhone}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, emergencyContactPhone: e.target.value }))
                      }
                      placeholder="+91 98000 00000"
                      className="w-full bg-white dark:bg-[#16171B] text-xs pl-9 pr-3.5 h-10 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] focus:border-[#18191E] outline-none font-medium transition-colors"
                    />
                  </div>
                </div>
              </div>
            </form>
          ) : activeSection === 'official' ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Employee Code */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33]">
                  <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">Official Employee Code</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-mono font-bold text-xs text-[#18191E] dark:text-white">{currentUser.employeeCode || 'DIR-111'}</span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="text-[#8A8C94] hover:text-[#18191E] dark:hover:text-white transition-colors cursor-pointer"
                      title="Copy code"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* 2. System Role */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33]">
                  <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">System Role & Access</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-xs text-[#18191E] dark:text-white capitalize">{currentUser.role.replace('_', ' ')}</span>
                    <Lock className="w-3.5 h-3.5 text-[#8A8C94]" />
                  </div>
                </div>

                {/* 3. Department */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33]">
                  <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">Department / Unit</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-xs text-[#18191E] dark:text-white">{currentUser.department || 'Executive'}</span>
                    <Lock className="w-3.5 h-3.5 text-[#8A8C94]" />
                  </div>
                </div>

                {/* 4. Designation */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33]">
                  <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">Official Designation</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-xs text-[#18191E] dark:text-white">{currentUser.designation || 'Staff'}</span>
                    <Lock className="w-3.5 h-3.5 text-[#8A8C94]" />
                  </div>
                </div>

                {/* 5. Assigned Location */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33]">
                  <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">Assigned Location / Branch</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-xs text-[#18191E] dark:text-white">{currentUser.branch || 'Head Office'}</span>
                    <Lock className="w-3.5 h-3.5 text-[#8A8C94]" />
                  </div>
                </div>

                {/* 6. Joining Date */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33]">
                  <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">Official Joining Date</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-xs text-[#18191E] dark:text-white">{currentUser.joiningDate || '2021-01-01'}</span>
                    <Lock className="w-3.5 h-3.5 text-[#8A8C94]" />
                  </div>
                </div>

                {/* 7. Reporting Manager */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33]">
                  <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">Reporting Manager</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-xs text-[#18191E] dark:text-white">{currentUser.reportingManager || 'Board / Leadership'}</span>
                    <UserCheck className="w-3.5 h-3.5 text-[#8A8C94]" />
                  </div>
                </div>

                {/* 8. Shift & Schedule */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33]">
                  <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">Assigned Shift Timing</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-xs text-[#18191E] dark:text-white">{currentUser.shift ? currentUser.shift.split('(')[0].trim() : 'General Shift'}</span>
                    <Clock className="w-3.5 h-3.5 text-[#8A8C94]" />
                  </div>
                </div>

                {/* 9. Employment Classification */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33]">
                  <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">Employment Status</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Permanent • On-Roll
                    </span>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                </div>

                {/* 10. Identity & KYC Status */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33]">
                  <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">Identity & KYC Status</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {currentUser.kycStatus === 'verified' ? 'Aadhaar & PAN Verified' : 'Compliance Verified'}
                    </span>
                    <Lock className="w-3.5 h-3.5 text-[#8A8C94]" />
                  </div>
                </div>

                {/* 11. Work Email Address */}
                <div className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33] sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-[#8A8C94] block uppercase">Official Corporate Email</span>
                    <span className="text-[10px] font-bold text-[#8A8C94] flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" />
                      Locked
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-medium text-xs text-[#18191E] dark:text-white select-all">{currentUser.email}</span>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedEmail ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* SECURITY & CHANGE PASSWORD SECTION */
            <div className="space-y-4">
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
                <form onSubmit={handleChangePassword} className="space-y-3.5">
                  {passwordError && (
                    <div className="p-3 rounded-[8px] bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{passwordError}</span>
                    </div>
                  )}

                  {/* Current Password */}
                  <div>
                    <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                      Current Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showCurrentPassword ? 'text' : 'password'}
                        required
                        value={passwordForm.currentPassword}
                        onChange={(e) => {
                          setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }));
                          setPasswordError(null);
                        }}
                        placeholder="Enter your current password"
                        className="w-full bg-white dark:bg-[#16171B] text-xs pl-9 pr-10 h-10 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] focus:border-[#18191E] outline-none font-medium transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8C94] hover:text-[#18191E] dark:hover:text-white transition-colors cursor-pointer"
                      >
                        {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* New Password & Confirm */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                        New Password <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Key className="w-4 h-4 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          value={passwordForm.newPassword}
                          onChange={(e) => {
                            setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }));
                            setPasswordError(null);
                          }}
                          placeholder="Min. 6 characters"
                          className="w-full bg-white dark:bg-[#16171B] text-xs pl-9 pr-10 h-10 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] focus:border-[#18191E] outline-none font-medium transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8C94] hover:text-[#18191E] dark:hover:text-white transition-colors cursor-pointer"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                        Confirm New Password <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Key className="w-4 h-4 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          value={passwordForm.confirmPassword}
                          onChange={(e) => {
                            setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }));
                            setPasswordError(null);
                          }}
                          placeholder="Re-enter new password"
                          className="w-full bg-white dark:bg-[#16171B] text-xs pl-9 pr-10 h-10 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] focus:border-[#18191E] outline-none font-medium transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8C94] hover:text-[#18191E] dark:hover:text-white transition-colors cursor-pointer"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Password Match / Strength Indicator */}
                  {passwordForm.newPassword && (
                    <div className="p-2.5 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33] text-[11px] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[#6E7079] dark:text-zinc-400">Password Strength:</span>
                        <span
                          className={cn(
                            'font-bold',
                            passwordForm.newPassword.length < 6
                              ? 'text-red-600'
                              : passwordForm.newPassword.length < 8
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          )}
                        >
                          {passwordForm.newPassword.length < 6
                            ? 'Too Short'
                            : passwordForm.newPassword.length < 8
                            ? 'Fair'
                            : 'Strong'}
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={cn(
                            'h-full transition-all duration-300',
                            passwordForm.newPassword.length < 6
                              ? 'w-1/4 bg-red-500'
                              : passwordForm.newPassword.length < 8
                              ? 'w-2/3 bg-amber-500'
                              : 'w-full bg-emerald-500'
                          )}
                        />
                      </div>
                      {passwordForm.confirmPassword && (
                        <div className="flex items-center gap-1.5 pt-0.5">
                          {passwordForm.newPassword === passwordForm.confirmPassword ? (
                            <span className="text-emerald-600 font-semibold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Passwords match
                            </span>
                          ) : (
                            <span className="text-rose-600 font-semibold flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" /> Passwords do not match
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Security Policy Reminder */}
                  <div className="p-3 rounded-[8px] bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-[11px] text-[#6E7079] dark:text-zinc-400 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <span>
                      For best security, use at least 8 characters with a combination of uppercase letters, numbers, and symbols.
                    </span>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </MasterModal>

      {/* 8-Section Master Dossier Modal */}
      {showMasterModal && (
        <EmployeeMasterModal
          isOpen={showMasterModal}
          onClose={() => setShowMasterModal(false)}
          employeeIdOrCode={currentUser.employeeCode || currentUser.id}
          isHrView={currentUser.role === 'super_admin' || currentUser.role === 'hr_manager'}
          onSaved={() => {
            setShowMasterModal(false);
          }}
        />
      )}

      {/* Interactive Avatar Crop & Arrange Modal */}
      {showCropModal && (
        <AvatarCropModal
          isOpen={showCropModal}
          imageSrc={cropImageSrc}
          userName={currentUser.name}
          onClose={() => setShowCropModal(false)}
          onApply={handleCroppedAvatarApply}
        />
      )}
    </>
  );
};
