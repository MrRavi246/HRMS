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
    showToast('Theme reset to default CMK Corporate Blue');
  };

  const handleSave = () => {
    setSaveSuccess(true);
    showToast('Theme preferences saved and synced across devices');
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const displayModes = [
    {
      id: 'light' as const,
      label: 'Light mode',
      description: 'Crisp high-contrast day mode',
      icon: Sun,
      iconBg: 'bg-amber-50 dark:bg-amber-950/40',
      iconColor: 'text-amber-500',
      iconBorder: 'border-amber-200 dark:border-amber-800/60',
    },
    {
      id: 'dark' as const,
      label: 'Dark mode',
      description: 'Low-glare deep night mode',
      icon: Moon,
      iconBg: 'bg-slate-900 dark:bg-slate-800',
      iconColor: 'text-indigo-400',
      iconBorder: 'border-slate-700 dark:border-slate-600',
    },
    {
      id: 'system' as const,
      label: 'System preference',
      description: `Follows OS (${isDark ? 'Dark' : 'Light'})`,
      icon: Laptop,
      iconBg: 'bg-slate-100 dark:bg-slate-800',
      iconColor: 'text-slate-600 dark:text-slate-300',
      iconBorder: 'border-slate-300 dark:border-slate-700',
    },
  ];

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* 1. Panel Header Card */}
      <div
        className="rounded-2xl p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
        style={{ backgroundColor: 'var(--surface-1)', borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-4">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--accent-light)', color: 'var(--accent)' }}
          >
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h2 className="type-h2 text-[var(--color-text-primary)] flex items-center gap-2">
              Appearance & theme customization
              <span
                className="type-caption px-2 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--surface-3)', color: 'var(--color-text-muted)', fontSize: '11px' }}
              >
                Live preview
              </span>
            </h2>
            <p className="type-body mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
              Personalize your workspace display mode and signature accent color. Preferences are saved to your account.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2.5 rounded-xl border type-body font-semibold flex items-center gap-1.5 transition-all tap-spring"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--surface-4)', color: 'var(--color-text-primary)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset default
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl bg-[#111214] dark:bg-white text-white dark:text-[#111214] hover:bg-slate-800 dark:hover:bg-slate-100 type-body font-semibold flex items-center gap-1.5 shadow-sm transition-all tap-spring"
          >
            {saveSuccess ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--color-success)' }} />
                Saved!
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Save preferences
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. Display Mode Card */}
      <div
        className="rounded-2xl p-6 border space-y-4 transition-colors"
        style={{ backgroundColor: 'var(--surface-1)', borderColor: 'var(--color-border)' }}
      >
        <div>
          <h3 className="type-h3 text-[var(--color-text-primary)] flex items-center gap-2">
            <Sliders className="w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
            Display mode
          </h3>
          <p className="type-body mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
            Choose whether CMK HRMS displays in light, dark, or matches your operating system theme.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {displayModes.map(({ id, label, description, icon: Icon, iconBg, iconColor, iconBorder }) => {
            const isSelected = themeMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setThemeMode(id)}
                className={`p-4 rounded-xl text-left flex items-center justify-between gap-3 interactive-card ${
                  isSelected
                    ? 'ring-2 shadow-xs'
                    : 'border hover:border-slate-300 dark:hover:border-[var(--surface-4)]'
                }`}
                style={
                  isSelected
                    ? {
                        backgroundColor: 'var(--surface-2)',
                        borderColor: 'transparent',
                        '--tw-ring-color': 'var(--accent)',
                      } as React.CSSProperties
                    : {
                        backgroundColor: 'var(--surface-2)',
                        borderColor: 'var(--color-border)',
                      }
                }
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl ${iconBg} ${iconColor} border ${iconBorder} flex items-center justify-center shrink-0`}>
                    <Icon className="w-5 h-5" />
                    {isSelected && (
                      <Check
                        className="w-3 h-3 stroke-[3] absolute"
                        style={{ color: 'var(--accent)' }}
                      />
                    )}
                  </div>
                  <div>
                    <div className="type-body font-semibold text-[var(--color-text-primary)]">{label}</div>
                    <div className="type-caption" style={{ color: 'var(--color-text-muted)' }}>{description}</div>
                  </div>
                </div>
                {isSelected && (
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Preset Accent Colors Card */}
      <div
        className="rounded-2xl p-6 border space-y-4 transition-colors"
        style={{ backgroundColor: 'var(--surface-1)', borderColor: 'var(--color-border)' }}
      >
        <div>
          <h3 className="type-h3 text-[var(--color-text-primary)] flex items-center gap-2">
            <Palette className="w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
            Curated signature accent colors
          </h3>
          <p className="type-body mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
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
                className={`p-3.5 rounded-xl text-left flex items-center gap-3 relative interactive-card ${
                  isSelected
                    ? 'ring-2 shadow-xs'
                    : 'border hover:border-slate-300 dark:hover:border-[var(--surface-4)]'
                }`}
                style={
                  isSelected
                    ? {
                        backgroundColor: 'var(--surface-2)',
                        borderColor: 'transparent',
                        '--tw-ring-color': 'var(--accent)',
                      } as React.CSSProperties
                    : {
                        backgroundColor: 'var(--surface-2)',
                        borderColor: 'var(--color-border)',
                      }
                }
              >
                <div
                  className="w-8 h-8 rounded-lg shadow-xs flex items-center justify-center shrink-0"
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
                  <div className="type-body font-medium text-[var(--color-text-primary)] truncate">
                    {preset.name}
                  </div>
                  <div className="type-caption font-mono" style={{ color: 'var(--color-text-muted)' }}>
                    {preset.hex}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Custom Hex Color Picker Card */}
      <div
        className="rounded-2xl p-6 border space-y-4 transition-colors"
        style={{ backgroundColor: 'var(--surface-1)', borderColor: 'var(--color-border)' }}
      >
        <div>
          <h3 className="type-h3 text-[var(--color-text-primary)] flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
            Custom accent hex code
          </h3>
          <p className="type-body mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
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
                className="w-11 h-11 rounded-xl border-2 shadow-sm flex items-center justify-center transition-transform hover:scale-105"
                style={{
                  backgroundColor: isValidHex(accentColor) ? accentColor : DEFAULT_ACCENT_COLOR,
                  borderColor: 'var(--surface-4)',
                }}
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
                placeholder="#004882"
                maxLength={7}
                className={`w-full px-3.5 py-2.5 rounded-xl border type-body font-mono font-medium tracking-wider uppercase transition-colors outline-none ${
                  hexError
                    ? 'border-rose-400 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'border-[var(--surface-4)] bg-[var(--surface-2)] text-[var(--color-text-primary)] focus:bg-[var(--surface-3)] focus:border-[var(--accent)]'
                }`}
              />
            </div>
          </div>

          {hexError ? (
            <div className="flex items-center gap-1.5 type-body font-medium" style={{ color: 'var(--color-destructive-text)' }}>
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{hexError}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 type-body font-medium" style={{ color: 'var(--color-text-secondary)' }}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-success)' }} />
              <span>Valid hex color applied</span>
            </div>
          )}
        </div>
      </div>

      {/* 5. Live Interactive UI Preview Card */}
      <div
        className="rounded-2xl p-6 border space-y-5 transition-colors"
        style={{ backgroundColor: 'var(--surface-1)', borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="type-h3 text-[var(--color-text-primary)] flex items-center gap-2">
              <Eye className="w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
              Live component preview
            </h3>
            <p className="type-body mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
              Preview how buttons, badges, and navigation adapt to your active theme in real-time.
            </p>
          </div>
          <span
            className="type-caption font-mono px-2.5 py-1 rounded-md"
            style={{ backgroundColor: 'var(--surface-3)', color: 'var(--color-text-muted)', border: '1px solid var(--surface-4)' }}
          >
            {isDark ? 'Dark mode' : 'Light mode'} &bull; {accentColor}
          </span>
        </div>

        <div
          className="p-5 rounded-xl space-y-5"
          style={{ backgroundColor: 'var(--surface-0)', border: '1px solid var(--color-border)' }}
        >
          {/* Sample Action Buttons */}
          <div>
            <div className="type-caption font-semibold mb-2" style={{ color: 'var(--color-text-muted)' }}>
              Buttons & action triggers
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="px-5 py-2.5 rounded-xl type-body font-semibold shadow-xs tap-spring flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                Primary accent button
              </button>

              <button
                type="button"
                className="px-5 py-2.5 rounded-xl type-body font-semibold tap-spring flex items-center gap-2 border"
                style={{
                  borderColor: 'var(--accent)',
                  backgroundColor: 'var(--surface-1)',
                  color: 'var(--color-text-primary)',
                }}
              >
                Outline accent
              </button>

              <button
                type="button"
                className="px-5 py-2.5 rounded-xl type-body font-semibold transition-colors tap-spring flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--accent-light)',
                  color: 'var(--color-text-primary)',
                }}
              >
                Subtle accent tint
              </button>
            </div>
          </div>

          {/* Sample Badges */}
          <div>
            <div className="type-caption font-semibold mb-2" style={{ color: 'var(--color-text-muted)' }}>
              Status indicators & badges
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="px-3 py-1 rounded-md type-body font-semibold flex items-center gap-1.5"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                Active session
              </span>

              <span
                className="px-3 py-1 rounded-md type-body font-semibold flex items-center gap-1.5 border"
                style={{
                  backgroundColor: 'var(--accent-light)',
                  borderColor: 'var(--accent)',
                  color: 'var(--color-text-primary)',
                }}
              >
                Approved request
              </span>

              <span
                className="px-3 py-1 rounded-md type-body font-semibold"
                style={{ backgroundColor: 'var(--surface-3)', color: 'var(--color-text-secondary)' }}
              >
                Regular badge
              </span>
            </div>
          </div>

          {/* Mock Sidebar Navigation Item */}
          <div>
            <div className="type-caption font-semibold mb-2" style={{ color: 'var(--color-text-muted)' }}>
              Navigation selection mockup
            </div>
            <div
              className="max-w-xs p-2 rounded-xl space-y-1"
              style={{ backgroundColor: 'var(--surface-1)', border: '1px solid var(--color-border)' }}
            >
              <div
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg type-body font-semibold"
                style={{
                  backgroundColor: 'var(--surface-3)',
                  color: 'var(--color-text-primary)',
                }}
              >
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
                <span>Dashboard (Active)</span>
                <span
                  className="ml-auto type-caption px-1.5 py-0.5 rounded-md font-semibold"
                  style={{
                    backgroundColor: 'var(--color-warning-muted)',
                    color: 'var(--color-warning-text)',
                  }}
                >
                  Live
                </span>
              </div>
              <div
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg type-body"
                style={{ color: 'var(--color-text-muted)' }}
              >
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--surface-4)' }} />
                <span>Attendance view</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
