import React, { useState, useEffect, useMemo } from 'react';
import { resolveAvatarUrl, isManualPhoto, getEffectiveAvatar } from '../../services/api';

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string | null;
  facePhotoUrl?: string | null;
  name?: string | null;
  alt?: string;
  className?: string;
  imgClassName?: string;
  fallbackText?: string;
  status?: 'active' | 'leave' | 'late' | 'absent' | 'resigned' | 'terminated' | string | null;
  statusTitle?: string;
  showStatusIndicator?: boolean;
}

// Deterministic pleasing palette for initials fallback
const AVATAR_PALETTES = [
  'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
  'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-200',
];

function getPalette(name?: string | null): string {
  if (!name) return AVATAR_PALETTES[7];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[index];
}

export function getInitials(name?: string | null, fallback = 'U'): string {
  if (!name) return fallback;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = React.memo(({
  src,
  facePhotoUrl,
  name,
  alt,
  className = 'w-10 h-10 rounded-full',
  imgClassName = '',
  fallbackText,
  status,
  statusTitle,
  showStatusIndicator = false,
  children,
  ...rest
}) => {
  const [hasError, setHasError] = useState(false);

  const resolvedUrl = useMemo(() => {
    return getEffectiveAvatar(src, facePhotoUrl);
  }, [src, facePhotoUrl]);

  useEffect(() => {
    setHasError(false);
  }, [resolvedUrl]);

  const initials = useMemo(() => {
    if (fallbackText) return fallbackText;
    return getInitials(name);
  }, [fallbackText, name]);

  const palette = useMemo(() => getPalette(name), [name]);

  const showImg = Boolean(resolvedUrl && !hasError);

  // Determine status dot styling if requested
  const statusColor = useMemo(() => {
    if (!status && !showStatusIndicator) return null;
    const s = String(status || '').toLowerCase();
    if (s === 'active' || s === 'present' || s === 'in office') return 'bg-emerald-500';
    if (s === 'late' || s === 'resigned' || s === 'probation') return 'bg-amber-500';
    if (s === 'leave' || s === 'on leave' || s === 'on_leave') return 'bg-sky-500';
    if (s === 'absent' || s === 'terminated') return 'bg-rose-500';
    return 'bg-emerald-500';
  }, [status, showStatusIndicator]);

  return (
    <div
      className={`relative shrink-0 select-none overflow-hidden flex items-center justify-center font-bold font-sans ${palette} ${className}`}
      {...rest}
    >
      {/* Background Initials: instantly rendered, no layout shifts */}
      <span className="w-full h-full flex items-center justify-center select-none uppercase tracking-tight text-[50%] leading-none pointer-events-none">
        {initials}
      </span>

      {/* Foreground Image */}
      {showImg && (
        <img
          src={resolvedUrl}
          alt={alt || name || 'User avatar'}
          loading="lazy"
          decoding="async"
          onError={() => setHasError(true)}
          className={`absolute inset-0 w-full h-full object-cover object-center ${imgClassName}`}
        />
      )}

      {/* Optional Status Indicator Dot */}
      {statusColor && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full ring-2 ring-white dark:ring-zinc-900 ${statusColor}`}
          title={statusTitle || status || undefined}
        />
      )}

      {children}
    </div>
  );
});

Avatar.displayName = 'Avatar';
