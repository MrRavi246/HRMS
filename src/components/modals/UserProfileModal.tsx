import React, { useState, useEffect, useRef } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  X,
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
} from 'lucide-react';
import { EmployeeMasterModal } from './EmployeeMasterModal';

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
];

export const UserProfileModal: React.FC = () => {
  const { currentUser, modalState, setModalState, updateCurrentUserData } = useHRMS();

  const isOpen = modalState.viewProfile;

  // File input ref for 1:1 image upload
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Editable Basic Info State (Note: email is intentionally strictly read-only)
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    avatar: '',
    address: 'Near Plant Works, Ring Road',
    emergencyContactName: 'Family Contact',
    emergencyContactPhone: '+91 98000 12345',
  });

  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [activeSection, setActiveSection] = useState<'basic' | 'official'>('basic');
  const [isSaving, setIsSaving] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [showMasterModal, setShowMasterModal] = useState(false);

  // Sync state whenever modal opens or currentUser changes
  useEffect(() => {
    if (currentUser) {
      setFormData({
        name: currentUser.name || '',
        phone: currentUser.phone || '',
        avatar: currentUser.avatar || AVATAR_PRESETS[0],
        address: currentUser.address || 'Near Plant Works, Ring Road',
        emergencyContactName: currentUser.emergencyContactName || 'Family Contact',
        emergencyContactPhone: currentUser.emergencyContactPhone || '+91 98000 12345',
      });
      setShowAvatarPicker(false);
      setActiveSection('basic');
      setUploadSuccess(false);
    }
  }, [currentUser, isOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    setModalState((prev) => ({ ...prev, viewProfile: false }));
  };

  // 1:1 Square Auto-Crop File Upload Handler
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Compute 1:1 center crop dimensions
        const size = Math.min(img.width, img.height);
        const startX = (img.width - size) / 2;
        const startY = (img.height - size) / 2;

        const TARGET_SIZE = 400; // 400x400 high-res 1:1 square
        const canvas = document.createElement('canvas');
        canvas.width = TARGET_SIZE;
        canvas.height = TARGET_SIZE;
        const ctx = canvas.getContext('2d');

        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          // Draw 1:1 square crop from center
          ctx.drawImage(img, startX, startY, size, size, 0, 0, TARGET_SIZE, TARGET_SIZE);
          const square1to1Url = canvas.toDataURL('image/jpeg', 0.92);
          setFormData((prev) => ({ ...prev, avatar: square1to1Url }));
          setUploadSuccess(true);
          setShowAvatarPicker(false);
          setTimeout(() => setUploadSuccess(false), 3000);
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      // NOTE: Email is strictly omitted to fulfill the requirement that employees cannot change their email
      await updateCurrentUserData({
        name: formData.name.trim() || currentUser.name,
        phone: formData.phone.trim() || currentUser.phone,
        avatar: formData.avatar || currentUser.avatar,
        address: formData.address,
        emergencyContactName: formData.emergencyContactName,
        emergencyContactPhone: formData.emergencyContactPhone,
      });
      handleClose();
    } catch (err: any) {
      console.error('Failed to save user profile:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      {/* Hidden 1:1 Image File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png, image/jpeg, image/webp"
        className="hidden"
        onChange={handleImageUpload}
      />

      <div
        className="bg-white w-full max-w-2xl rounded-[32px] shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. MODAL HEADER */}
        <div className="p-6 bg-gradient-to-r from-slate-900 via-[#181a20] to-slate-900 text-white relative flex items-center justify-between">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#A3E635] text-[#111214] inline-block mb-1 shadow-xs">
              MY PROFILE & IDENTITY
            </span>
            <h2 className="text-xl font-black tracking-tight">Personal Workforce Profile</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              View your company employment records and update your basic contact info
            </p>
          </div>

          <button
            onClick={handleClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. PROFILE HERO BANNER WITH 1:1 PHOTO UPLOAD */}
        <div className="p-6 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row items-center sm:items-start gap-4">
          <div className="relative group shrink-0">
            <div className="w-20 h-20 rounded-2xl overflow-hidden ring-4 ring-white shadow-md bg-slate-100 aspect-square">
              <img
                src={formData.avatar || currentUser.avatar}
                alt={currentUser.name}
                className="w-full h-full object-cover aspect-square"
              />
            </div>

            {/* Quick Upload Button Badge */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1.5 -right-1.5 p-1.5 rounded-xl bg-[#111214] text-[#A3E635] hover:bg-slate-800 shadow-md transition-all cursor-pointer"
              title="Upload 1:1 square photo"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 text-center sm:text-left min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h3 className="text-lg font-black text-[#111318] truncate">{currentUser.name}</h3>
              <span className="text-xs font-mono font-black bg-white px-2 py-0.5 rounded-md border border-slate-200 text-slate-700 shadow-2xs">
                #{currentUser.employeeCode || 'DIR-111'}
              </span>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-[#111214] text-[#A3E635] tracking-wider">
                {currentUser.role.replace('_', ' ')}
              </span>
            </div>

            <p className="text-xs font-bold text-slate-600 mt-0.5">
              {currentUser.designation || 'Corporate Staff'} •{' '}
              <span className="text-slate-800">{currentUser.department || 'CMK India'}</span>
            </p>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-2 text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-slate-400" />
                {currentUser.branch || 'Head Office'}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" />
                {currentUser.shift ? currentUser.shift.split('(')[0].trim() : 'General Shift'}
              </span>
              <span className="flex items-center gap-1 text-emerald-700 font-bold">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                Active Contract
              </span>
            </div>

            {/* Upload 1:1 Photo & Avatar Selection Trigger */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-slate-100 text-[#111214] border border-slate-200 rounded-xl text-xs font-bold shadow-2xs cursor-pointer transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-[#65A30D]" />
                <span>Upload 1:1 Picture</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAvatarPicker(!showAvatarPicker)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-600 hover:text-slate-900 text-xs font-semibold rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <span>Choose Preset</span>
              </button>

              {uploadSuccess && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg animate-in fade-in">
                  <Crop className="w-3 h-3" />
                  1:1 Cropped & Ready
                </span>
              )}
            </div>
          </div>
        </div>

        {/* AVATAR GALLERY DRAWER */}
        {showAvatarPicker && (
          <div className="px-6 py-3 bg-white border-b border-slate-200 animate-in fade-in duration-150">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-bold text-slate-600">Select an avatar preset or upload your photo:</p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-1"
              >
                <Upload className="w-3 h-3" />
                Upload from device (1:1)
              </button>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {AVATAR_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setFormData((prev) => ({ ...prev, avatar: preset }));
                    setShowAvatarPicker(false);
                  }}
                  className={`relative shrink-0 rounded-xl overflow-hidden ring-2 transition-all aspect-square ${
                    formData.avatar === preset ? 'ring-[#A3E635] scale-105 shadow-sm' : 'ring-slate-200 hover:ring-slate-300'
                  }`}
                >
                  <img src={preset} alt="Preset avatar" className="w-10 h-10 object-cover aspect-square" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 3. SECTION SWITCHER TABS */}
        <div className="px-6 pt-3 border-b border-slate-200 flex items-center gap-2 bg-white">
          <button
            type="button"
            onClick={() => setActiveSection('basic')}
            className={`pb-3 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSection === 'basic'
                ? 'border-[#111214] text-[#111214]'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Basic Info (Editable)</span>
            <span className="text-[9px] font-black bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full">
              You Can Edit
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('official')}
            className={`pb-3 px-3 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
              activeSection === 'official'
                ? 'border-[#111214] text-[#111214]'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>Official Records (Read Only)</span>
            <span className="text-[9px] font-black bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded-full">
              Locked
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowMasterModal(true)}
            className="ml-auto mb-2 px-3 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 shadow-2xs hover:scale-105 transition-all cursor-pointer"
          >
            <IdCard className="w-3.5 h-3.5 text-[var(--accent,#A3E635)]" />
            <span>Edit Full Master Dossier (8 Sections) ↗</span>
          </button>
        </div>

        {/* 4. FORM CONTENT BODY */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeSection === 'basic' ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-800">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <p className="font-medium">
                  You can update your <strong>Full Name</strong>, <strong>Contact Phone</strong>, <strong>1:1 Profile Photo</strong>, and <strong>Address</strong>. Email and official records are company-locked.
                </p>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Full Display Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-slate-50 focus:bg-white text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 focus:border-[#111214] outline-none font-medium transition-all"
                  />
                </div>
              </div>

              {/* Phone & Work Email (Email strictly read-only/locked) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Contact Phone / Mobile <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                      placeholder="+91 98765 43210"
                      className="w-full bg-slate-50 focus:bg-white text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 focus:border-[#111214] outline-none font-medium transition-all"
                    />
                  </div>
                </div>

                {/* Email - STRICTLY LOCKED / CANNOT CHANGE */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-slate-700">
                      Work Email Address
                    </label>
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" />
                      Locked
                    </span>
                  </div>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      disabled
                      readOnly
                      value={currentUser.email}
                      className="w-full bg-slate-100/90 text-slate-500 cursor-not-allowed text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 outline-none font-medium select-none"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Company assigned email; cannot be altered by employee.
                  </p>
                </div>
              </div>

              {/* Residential Address */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Residential / Local Address
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <textarea
                    rows={2}
                    value={formData.address}
                    onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                    placeholder="Enter current residential address..."
                    className="w-full bg-slate-50 focus:bg-white text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 focus:border-[#111214] outline-none font-medium transition-all resize-none"
                  />
                </div>
              </div>

              {/* Emergency Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Emergency Contact Name
                  </label>
                  <div className="relative">
                    <HeartHandshake className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={formData.emergencyContactName}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, emergencyContactName: e.target.value }))
                      }
                      placeholder="e.g. Spouse / Parent"
                      className="w-full bg-slate-50 focus:bg-white text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 focus:border-[#111214] outline-none font-medium transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Emergency Phone
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={formData.emergencyContactPhone}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, emergencyContactPhone: e.target.value }))
                      }
                      placeholder="+91 98000 00000"
                      className="w-full bg-slate-50 focus:bg-white text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 focus:border-[#111214] outline-none font-medium transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-800">
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                <p className="font-medium">
                  Official employment attributes are locked for compliance. To request changes to your
                  designation, department, or salary, please contact HR Operations.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Employee Code */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Official Employee Code
                  </label>
                  <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-200 font-mono text-xs font-black text-slate-700 flex items-center justify-between">
                    <span>{currentUser.employeeCode || 'DIR-111'}</span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>

                {/* System Role */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    System RBAC Role
                  </label>
                  <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 capitalize flex items-center justify-between">
                    <span>{currentUser.role.replace('_', ' ')}</span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>

                {/* Department */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Department</label>
                  <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>{currentUser.department || 'Executive'}</span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>

                {/* Official Designation */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Official Designation
                  </label>
                  <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>{currentUser.designation || 'Staff'}</span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>

                {/* Reporting Manager */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Reporting Manager
                  </label>
                  <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>{currentUser.reportingManager || 'Managing Head'}</span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>

                {/* Assigned Branch Plant */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Assigned Branch / Location
                  </label>
                  <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>{currentUser.branch || 'Head Office'}</span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>

                {/* Joining Date */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Joining Date
                  </label>
                  <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>{currentUser.joiningDate || '2021-01-01'}</span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>

                {/* Working Shift */}
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Rostered Shift
                  </label>
                  <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>{currentUser.shift || 'General Shift (09:30 AM - 06:30 PM)'}</span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. MODAL FOOTER */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2.5 rounded-2xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-2xl bg-[#111214] hover:bg-slate-800 text-white text-xs font-black flex items-center gap-2 shadow-md transition-all active:scale-98 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5 text-[#A3E635]" />
              <span>{isSaving ? 'Saving Changes...' : 'Save Basic Info'}</span>
            </button>
          </div>
        </form>
      </div>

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
    </div>
  );
};
