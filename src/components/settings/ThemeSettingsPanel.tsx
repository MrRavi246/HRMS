import React, { useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useHRMS } from '../../context/HRMSContext';
import {
  PRESET_THEME_COLORS,
  isValidHex,
  DEFAULT_ACCENT_COLOR,
  getContrastTextColor,
} from '../../utils/themeUtils';
import {
  Sun,
  Moon,
  Laptop,
  Check,
  RotateCcw,
  Sparkles,
  Palette,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Eye,
} from 'lucide-react';

export const ThemeSettingsPanel: React.FC = () => {
  const { themeMode, accentColor, setThemeMode, setAccentColor, resetTheme, isDark } = useTheme();
  const { showToast } = useHRMS();

  const [customHexInput, setCustomHexInput] = useState(accentColor);
  const [hexError, setHexError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleCustomHexChange = (val: string) => {
    let formatted = val.trim();
    if (!formatted.startsWith('#') && formatted.length > 0) {
      formatted = '#' + formatted;
    }
    setCustomHexInput(formatted);

    if (isValidHex(formatted)) {
      setHexError(null);
      setAccentColor(formatted);
    } else {
      if (formatted.length >= 7) {
        setHexError('Must be a valid 6-character hex color (e.g. #3B82F6)');
      }
    }
  };

  const handlePresetSelect = (hex: string) => {
    setCustomHexInput(hex);
    setHexError(null);
    setAccentColor(hex);
  };

  const handleReset = () => {
    resetTheme();
    setCustomHexInput(DEFAULT_ACCENT_COLOR);
    setHexError(null);
    showToast('Theme reset to default CMK Lime');
  };

  const handleSave = () => {
    setSaveSuccess(true);
    showToast('Theme preferences saved and synced across devices');
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 1. Panel Header Card */}
      <div className="bg-white dark:bg-[#15181E] rounded-3xl p-6 sm:p-7 border border-[#E8EAEF] dark:border-[#232732] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
        <div className="flex items-center gap-4">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
            style={{ backgroundColor: 'var(--accent-light)', color: 'var(--accent)' }}
          >
            <Palette className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#111318] dark:text-[#F3F4F6] tracking-tight flex items-center gap-2">
              Appearance & Theme Customization
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#ECFCCB] text-[#3F6212] dark:bg-lime-950/80 dark:text-lime-400">
                Live Preview
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Personalize your workspace display mode and signature accent color. Preferences are saved to your account.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2 rounded-xl border border-[#E8EAEF] dark:border-[#2D333F] bg-white dark:bg-[#1E222A] hover:bg-slate-50 dark:hover:bg-[#262B36] text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 shadow-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Default
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-[#111214] dark:bg-white text-white dark:text-[#111214] hover:bg-slate-800 dark:hover:bg-slate-100 text-xs font-black flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
          >
            {saveSuccess ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                Saved!
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                Save Preferences
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. Display Mode Card */}
      <div className="bg-white dark:bg-[#15181E] rounded-3xl p-6 sm:p-7 border border-[#E8EAEF] dark:border-[#232732] shadow-xs space-y-4 transition-colors">
        <div>
          <h3 className="text-sm font-black text-[#111318] dark:text-[#F3F4F6] tracking-tight flex items-center gap-2">
            <Sliders className="w-4 h-4 text-slate-400" />
            Display Mode
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Choose whether CMK HRMS displays in light, dark, or matches your operating system theme.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Light Mode Option */}
          <button
            type="button"
            onClick={() => setThemeMode('light')}
            className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 ${
              themeMode === 'light'
                ? 'border-[#111214] dark:border-white bg-slate-50 dark:bg-[#222733] shadow-xs'
                : 'border-[#E8EAEF] dark:border-[#282D38] bg-white dark:bg-[#1A1D24] hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/80 dark:hover:bg-[#20242D]'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-500 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center shrink-0">
                <Sun className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-[#111318] dark:text-[#F3F4F6]">Light Mode</div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Crisp high-contrast day mode</div>
              </div>
            </div>
            {themeMode === 'light' && (
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 shadow-xs"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            )}
          </button>

          {/* Dark Mode Option */}
          <button
            type="button"
            onClick={() => setThemeMode('dark')}
            className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 ${
              themeMode === 'dark'
                ? 'border-[#111214] dark:border-white bg-slate-50 dark:bg-[#222733] shadow-xs'
                : 'border-[#E8EAEF] dark:border-[#282D38] bg-white dark:bg-[#1A1D24] hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/80 dark:hover:bg-[#20242D]'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-slate-800 text-indigo-400 border border-slate-700 dark:border-slate-600 flex items-center justify-center shrink-0">
                <Moon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-[#111318] dark:text-[#F3F4F6]">Dark Mode</div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Low-glare deep night mode</div>
              </div>
            </div>
            {themeMode === 'dark' && (
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 shadow-xs"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            )}
          </button>

          {/* System Mode Option */}
          <button
            type="button"
            onClick={() => setThemeMode('system')}
            className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 ${
              themeMode === 'system'
                ? 'border-[#111214] dark:border-white bg-slate-50 dark:bg-[#222733] shadow-xs'
                : 'border-[#E8EAEF] dark:border-[#282D38] bg-white dark:bg-[#1A1D24] hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/80 dark:hover:bg-[#20242D]'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 flex items-center justify-center shrink-0">
                <Laptop className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-[#111318] dark:text-[#F3F4F6]">System Preference</div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Follows OS ({isDark ? 'Dark' : 'Light'})
                </div>
              </div>
            </div>
            {themeMode === 'system' && (
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 shadow-xs"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            )}
          </button>
        </div>
      </div>

      {/* 3. Preset Accent Colors Card */}
      <div className="bg-white dark:bg-[#15181E] rounded-3xl p-6 sm:p-7 border border-[#E8EAEF] dark:border-[#232732] shadow-xs space-y-4 transition-colors">
        <div>
          <h3 className="text-sm font-black text-[#111318] dark:text-[#F3F4F6] tracking-tight flex items-center gap-2">
            <Palette className="w-4 h-4 text-slate-400" />
            Curated Signature Accent Colors
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Select one of 8 enterprise-grade colors tuned for high readability and visual hierarchy.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {PRESET_THEME_COLORS.map((preset) => {
            const isSelected = accentColor.toUpperCase() === preset.hex.toUpperCase();
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePresetSelect(preset.hex)}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-center gap-3 relative group ${
                  isSelected
                    ? 'border-[#111214] dark:border-white bg-slate-50 dark:bg-[#222733] shadow-xs'
                    : 'border-[#E8EAEF] dark:border-[#282D38] bg-white dark:bg-[#1A1D24] hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/80 dark:hover:bg-[#20242D]'
                }`}
              >
                <div
                  className="w-8 h-8 rounded-xl shadow-xs flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                  style={{ backgroundColor: preset.hex }}
                >
                  {isSelected && (
                    <Check
                      className="w-4 h-4 stroke-[3]"
                      style={{
                        color: getContrastTextColor(preset.hex),
                      }}
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black text-[#111318] dark:text-[#F3F4F6] truncate">
                    {preset.name}
                  </div>
                  <div className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 uppercase">
                    {preset.hex}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Custom Hex Color Picker Card */}
      <div className="bg-white dark:bg-[#15181E] rounded-3xl p-6 sm:p-7 border border-[#E8EAEF] dark:border-[#232732] shadow-xs space-y-4 transition-colors">
        <div>
          <h3 className="text-sm font-black text-[#111318] dark:text-[#F3F4F6] tracking-tight flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-slate-400" />
            Custom Accent Hex Code
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Input an exact corporate brand hex code or use the interactive color wheel picker.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            {/* Native Color Input disguised as modern circle */}
            <label className="relative cursor-pointer shrink-0">
              <input
                type="color"
                value={isValidHex(accentColor) ? accentColor : DEFAULT_ACCENT_COLOR}
                onChange={(e) => handleCustomHexChange(e.target.value)}
                className="sr-only"
              />
              <div
                className="w-12 h-12 rounded-2xl border-2 border-slate-300 dark:border-slate-600 shadow-sm flex items-center justify-center transition-transform hover:scale-105"
                style={{ backgroundColor: isValidHex(accentColor) ? accentColor : DEFAULT_ACCENT_COLOR }}
                title="Click to open color picker"
              >
                <Palette className="w-5 h-5 mix-blend-difference text-white" />
              </div>
            </label>

            {/* Hex Text Input */}
            <div className="relative flex-1 sm:w-60">
              <input
                type="text"
                value={customHexInput}
                onChange={(e) => handleCustomHexChange(e.target.value)}
                placeholder="#A3E635"
                maxLength={7}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono font-bold tracking-wider uppercase transition-colors outline-none ${
                  hexError
                    ? 'border-rose-400 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'border-[#E8EAEF] dark:border-[#282D38] bg-slate-50 dark:bg-[#1A1D24] text-[#111318] dark:text-[#F3F4F6] focus:bg-white dark:focus:bg-[#20242D] focus:border-[#111214] dark:focus:border-white'
                }`}
              />
            </div>
          </div>

          {hexError ? (
            <div className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{hexError}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Valid hex color applied</span>
            </div>
          )}
        </div>
      </div>

      {/* 5. Live Interactive UI Preview Card */}
      <div className="bg-white dark:bg-[#15181E] rounded-3xl p-6 sm:p-7 border border-[#E8EAEF] dark:border-[#232732] shadow-xs space-y-5 transition-colors">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-[#111318] dark:text-[#F3F4F6] tracking-tight flex items-center gap-2">
              <Eye className="w-4 h-4 text-slate-400" />
              Live Component Preview
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Preview how buttons, active badges, and navigation elements adapt to your active theme in real-time.
            </p>
          </div>
          <span className="text-[10px] font-bold font-mono px-2.5 py-1 rounded-full bg-slate-100 dark:bg-[#1E222A] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            {isDark ? 'Dark Mode' : 'Light Mode'} &bull; {accentColor}
          </span>
        </div>

        <div className="p-6 rounded-2xl bg-[#F4F5F8] dark:bg-[#0E1014] border border-[#E8EAEF] dark:border-[#232732] space-y-6">
          {/* Sample Action Buttons */}
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wider">
              Buttons & Action Triggers
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="px-5 py-2.5 rounded-xl font-bold text-xs shadow-xs transition-transform active:scale-95 flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                Primary Accent Button
              </button>

              <button
                type="button"
                className="px-5 py-2.5 rounded-xl font-bold text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1A1D24] text-[#111318] dark:text-[#F3F4F6] transition-transform active:scale-95 flex items-center gap-2"
                style={{
                  borderColor: 'var(--accent)',
                }}
              >
                Outline Accent
              </button>

              <button
                type="button"
                className="px-5 py-2.5 rounded-xl font-bold text-xs transition-colors flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--accent-light)',
                  color: isDark ? '#FFFFFF' : '#111318',
                }}
              >
                Subtle Accent Tint
              </button>
            </div>
          </div>

          {/* Sample Badges */}
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wider">
              Status Indicators & Badges
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="px-3 py-1 rounded-full text-xs font-black flex items-center gap-1.5"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                Active Session
              </span>

              <span
                className="px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border"
                style={{
                  backgroundColor: 'var(--accent-light)',
                  borderColor: 'var(--accent)',
                  color: isDark ? '#FFFFFF' : '#111318',
                }}
              >
                Approved Request
              </span>

              <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Regular Badge
              </span>
            </div>
          </div>

          {/* Mock Sidebar Navigation Item */}
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wider">
              Navigation Selection Mockup
            </div>
            <div className="max-w-xs p-2 rounded-2xl bg-white dark:bg-[#15181E] border border-[#E8EAEF] dark:border-[#232732] space-y-1">
              <div
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-black"
                style={{
                  backgroundColor: isDark ? '#232732' : '#111214',
                  color: '#FFFFFF',
                }}
              >
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <span>Dashboard (Active)</span>
                <span
                  className="ml-auto text-[10px] px-1.5 py-0.5 rounded-md font-bold"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  Live
                </span>
              </div>
              <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400">
                <div className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600" />
                <span>Attendance View</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
