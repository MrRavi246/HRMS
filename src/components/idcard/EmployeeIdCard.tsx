import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Building2,
  ShieldCheck,
  Radio,
  MapPin,
  Phone,
  Droplet,
  Calendar,
  Sparkles,
  QrCode,
  CheckCircle2,
  Factory,
  Check,
} from 'lucide-react';
import { BackendEmployee, resolveAvatarUrl } from '../../services/api';
import { ExtendedEmployeeDetails, getExtendedEmployeeDetails } from '../../utils/employeeExtendedData';

export type IdCardTheme = 'signature_dark' | 'royal_navy' | 'enterprise_white' | 'industrial_plant';

interface EmployeeIdCardProps {
  employee: BackendEmployee;
  theme?: IdCardTheme;
  side?: 'front' | 'back';
  showLanyardSlot?: boolean;
  showHologram?: boolean;
  showEmergencyInfo?: boolean;
  showQrCode?: boolean;
  validUntil?: string;
  frontRef?: React.RefObject<HTMLDivElement | null>;
  backRef?: React.RefObject<HTMLDivElement | null>;
}

export const EmployeeIdCard: React.FC<EmployeeIdCardProps> = ({
  employee,
  theme = 'signature_dark',
  side = 'front',
  showLanyardSlot = true,
  showHologram = true,
  showEmergencyInfo = true,
  showQrCode = true,
  validUntil = '31-DEC-2028',
  frontRef,
  backRef,
}) => {
  const details: ExtendedEmployeeDetails = getExtendedEmployeeDetails(employee);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

  // Generate verified dynamic QR code for employee
  useEffect(() => {
    const payload = JSON.stringify({
      company: 'CMK ELECTRO POWER PVT. LTD.',
      id: details.employeeCode,
      name: details.name,
      dept: details.department,
      desig: details.designation,
      site: details.workingSite || 'Office',
      blood: details.bloodGroup || 'B+',
      verified: true,
      serial: `CMK-SEC-${details.employeeCode}-2026`,
    });

    QRCode.toDataURL(payload, {
      width: 256,
      margin: 1,
      color: {
        dark: theme === 'enterprise_white' ? '#0F172A' : '#FFFFFF',
        light: '#00000000', // transparent background
      },
    })
      .then((url) => setQrCodeDataUrl(url))
      .catch(() => {});
  }, [details, theme]);

  // Theme Styling Configuration
  const getThemeStyles = () => {
    switch (theme) {
      case 'royal_navy':
        return {
          cardBg: 'bg-gradient-to-b from-[#0A192F] via-[#0D2149] to-[#0A192F]',
          cardBorder: 'border-amber-400/40',
          accentBg: 'bg-amber-400',
          accentText: 'text-amber-300',
          accentBorder: 'border-amber-400/30',
          badgeText: 'text-[#0A192F]',
          highlightGradient: 'from-amber-400 via-yellow-200 to-amber-500',
          textColor: 'text-white',
          mutedText: 'text-slate-300',
          panelBg: 'bg-white/5 backdrop-blur-md border-white/10',
          hologramColor: 'from-amber-400/25 via-sky-400/25 to-purple-400/25',
          chipColor: '#F59E0B',
          barcodeColor: 'text-amber-300',
        };
      case 'enterprise_white':
        return {
          cardBg: 'bg-gradient-to-b from-white via-slate-50 to-slate-100 text-slate-900',
          cardBorder: 'border-slate-300 shadow-xl',
          accentBg: 'bg-[#111214]',
          accentText: 'text-emerald-700',
          accentBorder: 'border-slate-200',
          badgeText: 'text-white',
          highlightGradient: 'from-emerald-600 to-teal-700',
          textColor: 'text-slate-900',
          mutedText: 'text-slate-600',
          panelBg: 'bg-white/80 border-slate-200/90 shadow-sm',
          hologramColor: 'from-emerald-500/20 via-sky-500/20 to-purple-500/20',
          chipColor: '#10B981',
          barcodeColor: 'text-slate-800',
        };
      case 'industrial_plant':
        return {
          cardBg: 'bg-gradient-to-b from-[#18181B] via-[#27272A] to-[#18181B]',
          cardBorder: 'border-orange-500/40',
          accentBg: 'bg-orange-500',
          accentText: 'text-orange-400',
          accentBorder: 'border-orange-500/30',
          badgeText: 'text-black',
          highlightGradient: 'from-orange-500 via-amber-400 to-red-500',
          textColor: 'text-white',
          mutedText: 'text-zinc-300',
          panelBg: 'bg-white/5 backdrop-blur-md border-white/10',
          hologramColor: 'from-orange-500/25 via-yellow-400/25 to-pink-500/25',
          chipColor: '#F97316',
          barcodeColor: 'text-orange-400',
        };
      case 'signature_dark':
      default:
        return {
          cardBg: 'bg-gradient-to-b from-[#090D16] via-[#111827] to-[#0A0E17]',
          cardBorder: 'border-sky-500/30',
          accentBg: 'bg-[#004882]',
          accentText: 'text-sky-400',
          accentBorder: 'border-sky-500/30',
          badgeText: 'text-white',
          highlightGradient: 'from-sky-400 via-blue-500 to-[#004882]',
          textColor: 'text-white',
          mutedText: 'text-slate-300',
          panelBg: 'bg-white/[0.06] backdrop-blur-md border-white/10',
          hologramColor: 'from-sky-400/25 via-blue-400/25 to-indigo-400/25',
          chipColor: '#38BDF8',
          barcodeColor: 'text-sky-400',
        };
    }
  };

  const themeStyle = getThemeStyles();
  const isDark = theme !== 'enterprise_white';

  /* ---------------------------------------------------- */
  /* FRONT CARD FACE (Strict 9:16 Aspect Ratio)          */
  /* ---------------------------------------------------- */
  const renderFrontCard = () => (
    <div
      ref={frontRef as any}
      id="cmk-id-card-front"
      className={`relative w-full max-w-[360px] mx-auto aspect-[9/16] rounded-[28px] p-5 flex flex-col justify-between overflow-hidden shadow-2xl border ${themeStyle.cardBg} ${themeStyle.cardBorder} select-none transition-all`}
      style={{
        boxShadow: isDark
          ? '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 25px rgba(163, 230, 53, 0.08)'
          : '0 25px 50px -12px rgba(15, 23, 42, 0.25)',
      }}
    >
      {/* Background Micro Security Patterns */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.035]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0), linear-gradient(45deg, transparent 48%, currentColor 49%, currentColor 51%, transparent 52%)',
          backgroundSize: '16px 16px, 48px 48px',
        }}
      />

      {/* Holographic Watermark Glow */}
      {showHologram && (
        <div
          className={`absolute -top-12 -right-12 w-48 h-48 rounded-full bg-gradient-to-tr ${themeStyle.hologramColor} blur-2xl pointer-events-none`}
        />
      )}

      {/* TOP SECTION: Lanyard Slot & Corporate Brand Header */}
      <div className="relative z-10">
        {/* Lanyard Slot Punch Hole (9:16 standard badge) */}
        {showLanyardSlot && (
          <div className="flex justify-center mb-3">
            <div
              className={`w-14 h-3.5 rounded-full flex items-center justify-center shadow-inner ${
                isDark ? 'bg-black/80 border border-slate-700/80' : 'bg-slate-200 border border-slate-300'
              }`}
              title="Standard Lanyard Clip Slot"
            >
              <div className={`w-10 h-1 rounded-full ${isDark ? 'bg-slate-900' : 'bg-slate-300'}`} />
            </div>
          </div>
        )}

        {/* Corporate Brand Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-white border border-slate-200/60 shadow-xs flex items-center justify-center p-1 shrink-0">
              <img src="/cmk-logo.png" alt="CMK" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-1">
                <span className={`text-xs font-black tracking-wider uppercase font-sans ${themeStyle.textColor}`}>
                  CMK
                </span>
                <span className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded-md ${themeStyle.accentBg} ${themeStyle.badgeText}`}>
                  POWER
                </span>
              </div>
              <p className={`text-[8px] font-extrabold uppercase tracking-widest ${themeStyle.mutedText}`}>
                CMK ELECTRO POWER PVT. LTD.
              </p>
            </div>
          </div>

          {/* Contactless RFID / NFC Emblem */}
          <div className="flex items-center gap-1">
            <Radio className={`w-3.5 h-3.5 ${themeStyle.accentText}`} />
            <span className={`text-[8px] font-mono font-bold tracking-tighter ${themeStyle.mutedText}`}>
              RFID·NFC
            </span>
          </div>
        </div>

        {/* Holographic Security Band */}
        {showHologram && (
          <div className="mt-2.5 flex items-center justify-between px-2.5 py-1 rounded-lg bg-gradient-to-r from-white/10 via-white/5 to-white/10 border border-white/10">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className={`w-3 h-3 ${themeStyle.accentText}`} />
              <span className={`text-[8px] font-mono font-bold tracking-widest uppercase ${themeStyle.mutedText}`}>
                OFFICIAL WORKFORCE CREDENTIAL
              </span>
            </div>
            <span className={`text-[8px] font-mono font-black ${themeStyle.accentText}`}>
              SEC-2026
            </span>
          </div>
        )}
      </div>

      {/* MIDDLE SECTION: Employee Photo & Core Identity */}
      <div className="relative z-10 flex flex-col items-center text-center my-auto py-1">
        {/* Profile Picture with Status Ring */}
        <div className="relative mb-2.5">
          <div
            className={`w-24 h-24 rounded-full p-1 bg-gradient-to-tr ${themeStyle.highlightGradient} shadow-xl`}
          >
            <div className="w-full h-full rounded-full overflow-hidden relative flex items-center justify-center bg-slate-800 text-white font-bold text-2xl">
              <span>{((details.name || 'EM').trim().split(/\s+/).map((n: string) => n[0]).slice(0, 2).join('') || 'EM').toUpperCase()}</span>
              {details.avatar ? (
                <img
                  src={resolveAvatarUrl(details.avatar)}
                  alt={details.name}
                  crossOrigin="anonymous"
                  className="absolute inset-0 w-full h-full rounded-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                />
              ) : null}
            </div>
          </div>

          {/* Active Verified Beacon */}
          <span
            className={`absolute bottom-0 right-1 w-5 h-5 rounded-full flex items-center justify-center shadow-md ring-2 ${
              isDark ? 'ring-[#090D16]' : 'ring-white'
            } ${themeStyle.accentBg} ${themeStyle.badgeText}`}
            title="Verified Identity"
          >
            <Check className="w-3 h-3 stroke-[3]" />
          </span>
        </div>

        {/* Employee Full Name */}
        <h2 className={`text-base font-black tracking-tight leading-snug px-2 line-clamp-1 ${themeStyle.textColor}`}>
          {details.name}
        </h2>

        {/* Designation */}
        <p className={`text-xs font-bold mt-0.5 ${themeStyle.accentText}`}>
          {details.designation}
        </p>

        {/* Department & Site Badges */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
          <span className={`text-[9px] font-mono font-extrabold px-2.5 py-0.5 rounded-full border ${themeStyle.panelBg} ${themeStyle.textColor}`}>
            EMP-{details.employeeCode}
          </span>
          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${themeStyle.accentBorder} ${themeStyle.accentText} bg-black/30`}>
            {details.department}
          </span>
          <span
            className={`text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
              details.workingSite?.toLowerCase().includes('plant')
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
            }`}
          >
            {details.workingSite?.toLowerCase().includes('plant') ? (
              <Factory className="w-2.5 h-2.5" />
            ) : (
              <Building2 className="w-2.5 h-2.5" />
            )}
            <span>{details.workingSite || 'Office'}</span>
          </span>
        </div>

        {/* Key Metrics Micro-Pills */}
        <div className={`mt-3 w-full grid grid-cols-3 gap-1.5 p-2 rounded-2xl border ${themeStyle.panelBg}`}>
          <div className="text-center">
            <span className={`block text-[7.5px] font-extrabold uppercase tracking-wider ${themeStyle.mutedText}`}>
              Blood Grp
            </span>
            <span className={`text-[10px] font-black ${themeStyle.accentText}`}>
              {details.bloodGroup || 'B+'}
            </span>
          </div>
          <div className="text-center border-x border-white/10">
            <span className={`block text-[7.5px] font-extrabold uppercase tracking-wider ${themeStyle.mutedText}`}>
              Joined
            </span>
            <span className={`text-[9.5px] font-extrabold ${themeStyle.textColor}`}>
              {details.joiningDate ? details.joiningDate.slice(0, 7) : '2024'}
            </span>
          </div>
          <div className="text-center">
            <span className={`block text-[7.5px] font-extrabold uppercase tracking-wider ${themeStyle.mutedText}`}>
              Valid Till
            </span>
            <span className={`text-[9.5px] font-extrabold ${themeStyle.textColor}`}>
              {validUntil}
            </span>
          </div>
        </div>
      </div>

      {/* BOTTOM SECTION: Scannable QR & 1D Barcode */}
      <div className="relative z-10 pt-2 border-t border-white/10">
        <div className="flex items-center justify-between gap-2.5">
          {/* QR Code Container */}
          {showQrCode && (
            <div className={`p-1.5 rounded-xl border shrink-0 ${themeStyle.panelBg}`}>
              {qrCodeDataUrl ? (
                <img
                  src={qrCodeDataUrl}
                  alt="Verified QR Code"
                  className="w-12 h-12 object-contain"
                />
              ) : (
                <QrCode className={`w-12 h-12 ${themeStyle.accentText}`} />
              )}
            </div>
          )}

          {/* Barcode & Security Serial */}
          <div className="flex-1 min-w-0 flex flex-col items-end justify-center text-right">
            {/* Simulated 1D Barcode Graphic */}
            <div className={`font-mono text-xl tracking-[0.22em] leading-none select-none font-light ${themeStyle.barcodeColor}`}>
              ||| | |||| || ||| || ||||
            </div>
            <span className={`text-[8.5px] font-mono font-bold tracking-wider mt-1 ${themeStyle.mutedText}`}>
              *{details.employeeCode}*CMK*2026*
            </span>
            <span className={`text-[7px] font-extrabold uppercase tracking-widest text-emerald-400 mt-0.5`}>
              • Biometric Verified Profile
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  /* ---------------------------------------------------- */
  /* BACK CARD FACE (Strict 9:16 Aspect Ratio)           */
  /* ---------------------------------------------------- */
  const renderBackCard = () => (
    <div
      ref={backRef as any}
      id="cmk-id-card-back"
      className={`relative w-full max-w-[360px] mx-auto aspect-[9/16] rounded-[28px] p-5 flex flex-col justify-between overflow-hidden shadow-2xl border ${themeStyle.cardBg} ${themeStyle.cardBorder} select-none transition-all`}
      style={{
        boxShadow: isDark
          ? '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 25px rgba(163, 230, 53, 0.08)'
          : '0 25px 50px -12px rgba(15, 23, 42, 0.25)',
      }}
    >
      {/* Background Subtle Tech Grid */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.035]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '16px 16px',
        }}
      />

      {/* TOP SECTION: Lanyard Slot & Magnetic Stripe */}
      <div className="relative z-10">
        {/* Lanyard Slot Punch */}
        {showLanyardSlot && (
          <div className="flex justify-center mb-3">
            <div
              className={`w-14 h-3.5 rounded-full flex items-center justify-center shadow-inner ${
                isDark ? 'bg-black/80 border border-slate-700/80' : 'bg-slate-200 border border-slate-300'
              }`}
            >
              <div className={`w-10 h-1 rounded-full ${isDark ? 'bg-slate-900' : 'bg-slate-300'}`} />
            </div>
          </div>
        )}

        {/* Magnetic Stripe Bar */}
        <div className="w-full h-8 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 rounded-lg border border-white/10 flex items-center px-3 justify-between shadow-inner">
          <span className="text-[7px] font-mono text-slate-500 uppercase tracking-widest">
            CONTACTLESS TRACK 1 & 2 ENCODED
          </span>
          <div className="w-3 h-3 rounded-full bg-emerald-500/30 border border-emerald-400/50 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </div>
        </div>
      </div>

      {/* MIDDLE SECTION: Terms of Use, Emergency Profile & Instructions */}
      <div className="relative z-10 space-y-2.5 my-auto py-1">
        {/* Emergency Info Card */}
        {showEmergencyInfo && (
          <div className={`p-2.5 rounded-2xl border ${themeStyle.panelBg} space-y-1.5`}>
            <div className="flex items-center justify-between border-b border-white/10 pb-1">
              <span className={`text-[8px] font-black uppercase tracking-wider flex items-center gap-1 ${themeStyle.accentText}`}>
                <Droplet className="w-3 h-3" />
                <span>Medical & Emergency Info</span>
              </span>
              <span className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded ${themeStyle.accentBg} ${themeStyle.badgeText}`}>
                BG: {details.bloodGroup || 'B+'}
              </span>
            </div>

            <div className="text-[8.5px] space-y-0.5">
              <div className="flex justify-between">
                <span className={themeStyle.mutedText}>Emergency Contact:</span>
                <span className={`font-bold ${themeStyle.textColor}`}>
                  {details.emergencyContact?.name || 'Authorized Kin'} ({details.emergencyContact?.relation || 'Family'})
                </span>
              </div>
              <div className="flex justify-between">
                <span className={themeStyle.mutedText}>Helpline Phone:</span>
                <span className={`font-bold font-mono ${themeStyle.accentText}`}>
                  {details.emergencyContact?.phone || details.phone || '+91 98765 43210'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={themeStyle.mutedText}>Work Email:</span>
                <span className={`font-mono truncate max-w-[170px] ${themeStyle.textColor}`}>
                  {details.email}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Corporate Terms of Issuance */}
        <div className={`p-2.5 rounded-2xl border ${themeStyle.panelBg} text-[7.5px] leading-relaxed ${themeStyle.mutedText}`}>
          <p className="font-bold uppercase tracking-wider text-[8px] mb-1 text-slate-300">
            Terms of Issuance & Regulations:
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-slate-400">
            <li>This card is the exclusive property of <strong className="text-white">CMK Electro Power Pvt. Ltd.</strong></li>
            <li>Cardholder must display badge visibly while in company offices and manufacturing plants.</li>
            <li>Loss or damage must be reported to HR within 24 hours.</li>
            <li>If found, please surrender to the nearest CMK security post or drop in any India Post letterbox.</li>
          </ul>
        </div>

        {/* Facility Address */}
        <div className="text-center px-1">
          <p className={`text-[8px] font-black tracking-wider uppercase ${themeStyle.textColor}`}>
            Corporate Headquarters & Registered Works
          </p>
          <p className={`text-[7px] ${themeStyle.mutedText} leading-normal`}>
            Plot No. 24, GIDC Industrial Estate, Rajkot, Gujarat - 360024, India
          </p>
          <p className={`text-[7px] font-mono mt-0.5 ${themeStyle.accentText}`}>
            Phone: +91 (281) 2345678 • Email: career@cmkindia.com
          </p>
        </div>
      </div>

      {/* BOTTOM SECTION: HR Authorization & Signatory Seal */}
      <div className="relative z-10 pt-2 border-t border-white/10 flex items-end justify-between gap-3">
        {/* Signatory Seal */}
        <div>
          <div className="h-7 flex items-center">
            {/* Elegant Digital Signature Script */}
            <span className="font-serif italic text-sm text-emerald-400 tracking-wider">
              Riddhi Y. Puranik
            </span>
          </div>
          <div className="border-t border-slate-500/50 pt-0.5">
            <p className={`text-[7.5px] font-black uppercase tracking-wider ${themeStyle.textColor}`}>
              Authorized Signatory
            </p>
            <p className={`text-[6.5px] ${themeStyle.mutedText}`}>
              HR & People Operations Head
            </p>
          </div>
        </div>

        {/* Corporate Security Hologram Stamp */}
        <div className="text-right">
          <div className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[7.5px] font-mono font-bold ${themeStyle.accentBorder} ${themeStyle.accentText} bg-black/40`}>
            <ShieldCheck className="w-3 h-3" />
            <span>ISO 9001:2015</span>
          </div>
          <p className={`text-[6.5px] font-mono mt-1 ${themeStyle.mutedText}`}>
            ISSUE-VER: 2026/09
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full">
      {side === 'front' && renderFrontCard()}
      {side === 'back' && renderBackCard()}
    </div>
  );
};
