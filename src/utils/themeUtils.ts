export type ThemeMode = 'light' | 'dark' | 'system';

export interface PresetColor {
  id: string;
  name: string;
  hex: string;
  badge?: string;
}

export const PRESET_THEME_COLORS: PresetColor[] = [
  { id: 'cmk-blue', name: 'CMK Corporate Blue (Default)', hex: '#004882', badge: 'Default' },
  { id: 'sapphire', name: 'Sapphire Blue', hex: '#2563EB' },
  { id: 'sky', name: 'Electric Sky', hex: '#0284C7' },
  { id: 'indigo', name: 'Royal Indigo', hex: '#6366F1' },
  { id: 'emerald', name: 'Emerald Green', hex: '#10B981' },
  { id: 'teal', name: 'Nordic Teal', hex: '#0D9488' },
  { id: 'violet', name: 'Deep Violet', hex: '#8B5CF6' },
  { id: 'rose', name: 'Modern Rose', hex: '#F43F5E' },
  { id: 'amber', name: 'Warm Amber', hex: '#F59E0B' },
];

export const DEFAULT_ACCENT_COLOR = '#004882';
export const DEFAULT_THEME_MODE: ThemeMode = 'light';

export const HEX_REGEX = /^#([0-9A-Fa-f]{6})$/;

export function isValidHex(hex: string): boolean {
  return HEX_REGEX.test(hex.trim());
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!isValidHex(hex)) return null;
  const cleanHex = hex.trim().replace('#', '');
  const r = parseInt(cleanHex.substring(0, 2), 16);
  const g = parseInt(cleanHex.substring(2, 4), 16);
  const b = parseInt(cleanHex.substring(4, 6), 16);
  return { r, g, b };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (val: number) => Math.min(255, Math.max(0, Math.round(val)));
  const toHex = (c: number) => clamp(c).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Adjust brightness by percentage (-100 to 100)
 */
export function adjustBrightness(hex: string, percent: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const factor = percent / 100;
  if (factor > 0) {
    // Lighten towards 255
    const r = rgb.r + (255 - rgb.r) * factor;
    const g = rgb.g + (255 - rgb.g) * factor;
    const b = rgb.b + (255 - rgb.b) * factor;
    return rgbToHex(r, g, b);
  } else {
    // Darken towards 0
    const absFactor = Math.abs(factor);
    const r = rgb.r * (1 - absFactor);
    const g = rgb.g * (1 - absFactor);
    const b = rgb.b * (1 - absFactor);
    return rgbToHex(r, g, b);
  }
}

/**
 * Calculates WCAG relative luminance to determine optimal foreground contrast text.
 */
export function getRelativeLuminance(r: number, g: number, b: number): number {
  const sRGB = [r / 255, g / 255, b / 255].map((val) => {
    return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2];
}

export function getContrastTextColor(hex: string): '#111214' | '#FFFFFF' {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#111214';
  const luminance = getRelativeLuminance(rgb.r, rgb.g, rgb.b);
  // If luminance > 0.4, use dark text; otherwise white text
  return luminance > 0.4 ? '#111214' : '#FFFFFF';
}

export interface AccentPalette {
  accent: string;
  accentHover: string;
  accentActive: string;
  accentLight: string;
  accentMuted: string;
  accentLightGrad: string;
  accentDark: string;
  accentGradient: string;
  accentForeground: string;
  accentRgb: string;
}

export function deriveAccentPalette(hex: string): AccentPalette {
  const safeHex = isValidHex(hex) ? hex : DEFAULT_ACCENT_COLOR;
  const rgb = hexToRgb(safeHex) || { r: 0, g: 72, b: 130 };
  
  const accentForeground = getContrastTextColor(safeHex);
  const luminance = getRelativeLuminance(rgb.r, rgb.g, rgb.b);
  // For deep corporate colors (like #004882), brightening on hover looks clean and responsive
  const accentHover = luminance < 0.25 ? adjustBrightness(safeHex, 14) : adjustBrightness(safeHex, -10);
  const accentActive = adjustBrightness(safeHex, -16);
  const accentLight = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.12)`;
  const accentMuted = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.22)`;
  const accentLightGrad = adjustBrightness(safeHex, 18);
  const accentDark = adjustBrightness(safeHex, -22);
  const accentGradient = `linear-gradient(135deg, ${accentLightGrad} 0%, ${safeHex} 50%, ${accentDark} 100%)`;
  const accentRgb = `${rgb.r}, ${rgb.g}, ${rgb.b}`;

  return {
    accent: safeHex,
    accentHover,
    accentActive,
    accentLight,
    accentMuted,
    accentLightGrad,
    accentDark,
    accentGradient,
    accentForeground,
    accentRgb,
  };
}

export function resolveThemeMode(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  }
  return mode;
}

/**
 * Injects dynamic CSS variables on document.documentElement
 */
export function applyThemeToDocument(accentColor: string, mode: ThemeMode): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const safeHex = isValidHex(accentColor) ? accentColor : DEFAULT_ACCENT_COLOR;
  const palette = deriveAccentPalette(safeHex);
  const resolvedMode = resolveThemeMode(mode);

  // Set CSS variables
  root.style.setProperty('--accent', palette.accent);
  root.style.setProperty('--accent-hover', palette.accentHover);
  root.style.setProperty('--accent-active', palette.accentActive);
  root.style.setProperty('--accent-light', palette.accentLight);
  root.style.setProperty('--accent-muted', palette.accentMuted);
  root.style.setProperty('--accent-light-grad', palette.accentLightGrad);
  root.style.setProperty('--accent-dark', palette.accentDark);
  root.style.setProperty('--accent-gradient', palette.accentGradient);
  root.style.setProperty('--accent-fg', palette.accentForeground);
  root.style.setProperty('--accent-rgb', palette.accentRgb);

  // Dark class toggle
  if (resolvedMode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.setAttribute('data-theme-mode', mode);
  root.setAttribute('data-resolved-theme', resolvedMode);
}
