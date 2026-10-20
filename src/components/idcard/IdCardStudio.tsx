import React, { useState, useRef } from 'react';
import {
  Download,
  Printer,
  Sparkles,
  Repeat,
  Palette,
  Sliders,
  ShieldCheck,
  Check,
  Share2,
  FileCheck,
  Building2,
  Eye,
  Layers,
  HelpCircle,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { BackendEmployee } from '../../services/api';
import { EmployeeIdCard, IdCardTheme } from './EmployeeIdCard';
import { Button } from '../common/Button';
import { Avatar } from '../common/Avatar';
import { useHRMS } from '../../context/HRMSContext';

interface IdCardStudioProps {
  employee: BackendEmployee;
  onClose?: () => void;
  isModal?: boolean;
}

export const IdCardStudio: React.FC<IdCardStudioProps> = ({ employee, onClose, isModal = false }) => {
  const { showToast } = useHRMS();

  // Customizer State
  const [theme, setTheme] = useState<IdCardTheme>('signature_dark');
  const [activeView, setActiveView] = useState<'front' | 'back' | 'both'>('both');
  const [isFlipped, setIsFlipped] = useState(false);
  const [showLanyardSlot, setShowLanyardSlot] = useState(true);
  const [showHologram, setShowHologram] = useState(true);
  const [showEmergencyInfo, setShowEmergencyInfo] = useState(true);
  const [showQrCode, setShowQrCode] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  // References for HTML2Canvas capture
  const frontCardRef = useRef<HTMLDivElement | null>(null);
  const backCardRef = useRef<HTMLDivElement | null>(null);

  // Download high-resolution PNG (9:16 aspect ratio)
  const handleDownload = async (side: 'front' | 'back') => {
    const targetElement =
      side === 'front'
        ? frontCardRef.current || document.getElementById('cmk-id-card-front')
        : backCardRef.current || document.getElementById('cmk-id-card-back');

    if (!targetElement) {
      showToast('Error: ID Card element not found for export');
      return;
    }

    try {
      setIsExporting(true);
      showToast(`Generating ultra high-resolution 9:16 ${side.toUpperCase()} ID Card...`);

      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(targetElement, {
        scale: 3, // 3x scale produces 1080x1920 crisp print resolution
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
        logging: false,
      } as any);

      const image = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      const filename = `CMK_ID_Card_${employee.employee_code || employee.id}_${side.toUpperCase()}_9x16.png`;

      downloadLink.download = filename;
      downloadLink.href = image;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);

      showToast(`Downloaded ${filename} successfully!`);
    } catch (err: any) {
      showToast('Export error: Unable to generate card image.');
    } finally {
      setIsExporting(false);
    }
  };

  // Download both Front and Back in one action
  const handleDownloadBoth = async () => {
    await handleDownload('front');
    setTimeout(() => {
      handleDownload('back');
    }, 800);
  };

  // Print ID Card
  const handlePrint = () => {
    window.print();
  };

  // Copy Verification Link
  const handleCopyLink = () => {
    const url = `https://cmkindia.com/verify-id?emp=${employee.employee_code}`;
    navigator.clipboard.writeText(url);
    showToast('Employee verification link copied to clipboard!');
  };

  return (
    <div className="space-y-6">
      {/* Studio Top Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#A3E635] animate-pulse" />
            <h2 className="text-base sm:text-lg font-black text-[#111318]">
              9:16 Corporate ID Card Generator
            </h2>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#111214] text-[#A3E635]">
              Strict 9:16 Ratio
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Official verifiable identity badge for <strong>{employee.name}</strong> (EMP-{employee.employee_code}) with dynamic QR code & holographic seal.
          </p>
        </div>

        {/* Global Export Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDownload('front')}
            disabled={isExporting}
            className="rounded-2xl border-slate-200 text-xs font-bold hover:bg-slate-50"
            icon={<Download className="w-3.5 h-3.5 text-brand-600" />}
          >
            Download Front (9:16)
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDownload('back')}
            disabled={isExporting}
            className="rounded-2xl border-slate-200 text-xs font-bold hover:bg-slate-50"
            icon={<Download className="w-3.5 h-3.5 text-purple-600" />}
          >
            Download Back (9:16)
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleDownloadBoth}
            disabled={isExporting}
            className="rounded-2xl bg-[#111214] text-white hover:bg-slate-800 text-xs font-black shadow-sm"
            icon={<Sparkles className="w-3.5 h-3.5 text-[#A3E635]" />}
          >
            Download Both
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="rounded-2xl border-slate-200 text-xs font-bold hover:bg-slate-50"
            icon={<Printer className="w-3.5 h-3.5" />}
          >
            Print Card
          </Button>
        </div>
      </div>

      {/* Main Studio Grid: Controls (Left) + Interactive 9:16 Card Canvas (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Customizer Controls (5 Columns) */}
        <div className="xl:col-span-4 space-y-4">
          {/* 1. Theme Selector */}
          <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              <Palette className="w-3.5 h-3.5 text-brand-600" />
              <span>Badge Color Theme</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  id: 'signature_dark' as IdCardTheme,
                  label: 'Signature Dark',
                  accent: 'bg-[#A3E635]',
                  bg: 'bg-slate-950',
                  desc: 'CMK Lime & Onyx',
                },
                {
                  id: 'royal_navy' as IdCardTheme,
                  label: 'Royal Navy',
                  accent: 'bg-amber-400',
                  bg: 'bg-[#0A192F]',
                  desc: 'Executive Gold',
                },
                {
                  id: 'enterprise_white' as IdCardTheme,
                  label: 'Enterprise White',
                  accent: 'bg-emerald-600',
                  bg: 'bg-white border border-slate-300',
                  desc: 'Print-Ready Clean',
                },
                {
                  id: 'industrial_plant' as IdCardTheme,
                  label: 'Industrial Plant',
                  accent: 'bg-orange-500',
                  bg: 'bg-zinc-900',
                  desc: 'Safety Orange',
                },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setTheme(item.id)}
                  className={`p-3 rounded-2xl text-left border transition-all flex flex-col justify-between h-20 ${
                    theme === item.id
                      ? 'border-[#111214] ring-2 ring-[#111214]/10 bg-slate-50/80'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-3.5 h-3.5 rounded-full ${item.bg} flex items-center justify-center`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${item.accent}`} />
                      </span>
                      <span className="text-xs font-bold text-[#111318]">{item.label}</span>
                    </div>
                    {theme === item.id && <Check className="w-3.5 h-3.5 text-brand-600 stroke-[3]" />}
                  </div>
                  <span className="text-[10px] text-slate-500 font-medium">{item.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 2. View Mode & Orientation */}
          <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              <Layers className="w-3.5 h-3.5 text-brand-600" />
              <span>Card Face Display</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'both', label: 'Dual (Front & Back)' },
                { id: 'front', label: 'Front Face' },
                { id: 'back', label: 'Back Face' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setActiveView(m.id as any)}
                  className={`py-2.5 px-2 rounded-2xl text-xs font-bold transition-all text-center ${
                    activeView === m.id
                      ? 'bg-[#111214] text-white shadow-xs'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Toggleable Security & Feature Elements */}
          <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              <Sliders className="w-3.5 h-3.5 text-brand-600" />
              <span>Card Elements & Badges</span>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  label: 'Lanyard Slot Punch Hole',
                  desc: 'Standard top slot for physical lanyard clips',
                  value: showLanyardSlot,
                  setter: setShowLanyardSlot,
                },
                {
                  label: 'Holographic Security Seal',
                  desc: 'Iridescent optical authenticity stamp',
                  value: showHologram,
                  setter: setShowHologram,
                },
                {
                  label: 'Dynamic Scannable QR Code',
                  desc: 'Biometric & verification URL code',
                  value: showQrCode,
                  setter: setShowQrCode,
                },
                {
                  label: 'Medical & Emergency Contacts',
                  desc: 'Blood group and emergency numbers on back',
                  value: showEmergencyInfo,
                  setter: setShowEmergencyInfo,
                },
              ].map((toggle, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 rounded-2xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100"
                >
                  <div className="pr-2">
                    <p className="text-xs font-bold text-[#111318]">{toggle.label}</p>
                    <p className="text-[10px] text-slate-500">{toggle.desc}</p>
                  </div>
                  <button
                    onClick={() => toggle.setter(!toggle.value)}
                    className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer p-0.5 shrink-0 ${
                      toggle.value ? 'bg-[#111214]' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform transform ${
                        toggle.value ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Employee Quick Metadata Card */}
          <div className="p-4 rounded-3xl bg-slate-50 border border-slate-200 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold uppercase tracking-wider text-[10px] text-slate-400">
                Active Employee Profile
              </span>
              <button
                onClick={handleCopyLink}
                className="text-[10px] font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                <span>Copy QR Link</span>
              </button>
            </div>
            <div className="flex items-center gap-3">
              <Avatar
                src={employee.avatar}
                name={employee.name}
                className="w-10 h-10 rounded-full ring-2 ring-white shadow-xs"
              />
              <div className="min-w-0 flex-1">
                <p className="font-black text-sm text-[#111318] truncate">{employee.name}</p>
                <p className="text-slate-500 text-[11px] truncate">
                  {employee.designation} • {employee.department}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive 9:16 Canvas & Badge Preview (8 Columns) */}
        <div className="xl:col-span-8 bg-slate-100/70 p-6 sm:p-8 rounded-3xl border border-slate-200 flex flex-col items-center justify-center min-h-[660px]">
          {/* Top Aspect Ratio Indicator Pill */}
          <div className="mb-6 flex items-center gap-2 bg-white/90 backdrop-blur-md px-4 py-1.5 rounded-full border border-slate-200 shadow-xs text-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span className="font-bold text-slate-700">Display Ratio:</span>
            <span className="font-mono font-black text-[#111214] bg-slate-100 px-2 py-0.5 rounded-md">
              9:16 (Standard Lanyard Format)
            </span>
          </div>

          {/* Side-by-side or Single View */}
          {activeView === 'both' ? (
            <div className="w-full flex flex-col md:flex-row items-center justify-center gap-8">
              {/* FRONT CARD CONTAINER */}
              <div className="flex flex-col items-center gap-3 w-full max-w-[340px]">
                <div className="flex items-center justify-between w-full px-2 text-xs font-bold text-slate-600">
                  <span>Front Side</span>
                  <button
                    onClick={() => handleDownload('front')}
                    className="text-[11px] text-brand-600 hover:text-brand-700 font-extrabold flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    <span>Save PNG</span>
                  </button>
                </div>
                <EmployeeIdCard
                  employee={employee}
                  theme={theme}
                  side="front"
                  showLanyardSlot={showLanyardSlot}
                  showHologram={showHologram}
                  showEmergencyInfo={showEmergencyInfo}
                  showQrCode={showQrCode}
                  frontRef={frontCardRef}
                />
              </div>

              {/* BACK CARD CONTAINER */}
              <div className="flex flex-col items-center gap-3 w-full max-w-[340px]">
                <div className="flex items-center justify-between w-full px-2 text-xs font-bold text-slate-600">
                  <span>Back Side</span>
                  <button
                    onClick={() => handleDownload('back')}
                    className="text-[11px] text-purple-600 hover:text-purple-700 font-extrabold flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    <span>Save PNG</span>
                  </button>
                </div>
                <EmployeeIdCard
                  employee={employee}
                  theme={theme}
                  side="back"
                  showLanyardSlot={showLanyardSlot}
                  showHologram={showHologram}
                  showEmergencyInfo={showEmergencyInfo}
                  showQrCode={showQrCode}
                  backRef={backCardRef}
                />
              </div>
            </div>
          ) : (
            /* Single Card View with 3D Flip capability */
            <div className="flex flex-col items-center gap-4 w-full max-w-[360px]">
              <div className="flex items-center justify-between w-full px-2 text-xs font-bold text-slate-600">
                <span className="capitalize">{activeView} Side Preview</span>
                <button
                  onClick={() => setActiveView(activeView === 'front' ? 'back' : 'front')}
                  className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5 shadow-xs"
                >
                  <Repeat className="w-3.5 h-3.5 text-brand-600" />
                  <span>Flip to {activeView === 'front' ? 'Back' : 'Front'}</span>
                </button>
              </div>

              <EmployeeIdCard
                employee={employee}
                theme={theme}
                side={activeView}
                showLanyardSlot={showLanyardSlot}
                showHologram={showHologram}
                showEmergencyInfo={showEmergencyInfo}
                showQrCode={showQrCode}
                frontRef={activeView === 'front' ? frontCardRef : undefined}
                backRef={activeView === 'back' ? backCardRef : undefined}
              />
            </div>
          )}

          {/* Quick Specifications Footer */}
          <div className="mt-8 text-center text-xs text-slate-500">
            <p className="font-semibold">
              Dimensions: <strong>9:16 Aspect Ratio</strong> (54mm × 96mm printable standard).
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Includes high-res vector graphics, live scannable QR verification, micro-security watermark, and barcode.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
