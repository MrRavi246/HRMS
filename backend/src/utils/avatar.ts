import crypto from 'crypto';

export const DEFAULT_AVATAR_URL =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';

/**
 * Deterministic short SHA-256 content hash for cache-busting avatar URLs.
 */
export function computeAvatarVersion(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 12);
}

export function isManualPhoto(avatar: string | null | undefined): boolean {
  if (!avatar) return false;
  const trimmed = avatar.trim();
  if (!trimmed) return false;
  if (trimmed.includes('api.dicebear.com')) return false;
  if (/\/employees\/[^/]+\/photo/i.test(trimmed)) return false;
  if (trimmed.includes('photo-1534528741775-53994a69daeb')) return false;
  return true;
}

/**
 * Avatar sanitization utility for JSON API responses.
 * Prevents large inline `data:` or raw base64 strings in `users.avatar`
 * from bloating list/detail payloads and triggering HTTP/2 or proxy resets.
 */
export function isInlineBase64Image(avatar: string | null | undefined): boolean {
  if (!avatar || typeof avatar !== 'string') return false;
  const trimmed = avatar.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:')) return true;
  if (
    !trimmed.startsWith('http://') &&
    !trimmed.startsWith('https://') &&
    !trimmed.startsWith('/') &&
    trimmed.length > 200
  ) {
    return true;
  }
  return false;
}

function isLocalAvatarPath(avatar: string): boolean {
  return (
    avatar.startsWith('/avatars/') ||
    avatar.startsWith('/uploads/') ||
    avatar.startsWith('avatars/') ||
    avatar.startsWith('uploads/')
  );
}

export function sanitizeAvatarUrl(
  avatar: string | null | undefined,
  entityId?: string | null,
  fallback: string | null = null
): string | null {
  if (!avatar || typeof avatar !== 'string') return fallback;
  const trimmed = avatar.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return fallback;

  if (isInlineBase64Image(trimmed) || isLocalAvatarPath(trimmed)) {
    return entityId
      ? `/api/v1/employees/${entityId}/photo?source=manual&v=${computeAvatarVersion(trimmed)}`
      : fallback;
  }

  return trimmed;
}

export interface CanonicalAvatarInput {
  id: string;
  userAvatar?: string | null;
  user?: { avatar?: string | null } | null;
  facePhotoUrl?: string | null;
  faceEnrollment?: { id?: string | null; facePhotoUrl?: string | null; updatedAt?: Date | null } | null;
  avatar?: string | null;
}

/**
 * Single canonical avatar resolver shared across AuthService, EmployeeService,
 * EmployeeMasterService, and SocketService.
 * Priority:
 * 1. Manual uploaded photo on User.avatar (with deterministic `&v=` hash when served via /photo)
 * 2. Biometric FaceEnrollment.facePhotoUrl (with deterministic `&v=` hash)
 * 3. Non-manual User.avatar or fallback
 */
export function resolveCanonicalEmployeeAvatar(
  emp: CanonicalAvatarInput,
  apiBase?: string,
  fallback: string | null = DEFAULT_AVATAR_URL
): { avatar: string | null; facePhotoUrl: string | null } {
  const base = (apiBase || '').replace(/\/$/, '') || '/api/v1';
  const photoEndpoint = `${base}/employees/${emp.id}/photo`;

  const rawUserAvatar = emp.user?.avatar ?? emp.userAvatar ?? emp.avatar ?? null;
  const rawFace =
    emp.faceEnrollment?.facePhotoUrl ??
    emp.facePhotoUrl ??
    (emp.faceEnrollment?.id ? emp.faceEnrollment.id : null);

  const facePhotoUrl = rawFace
    ? `${photoEndpoint}?source=face&v=${computeAvatarVersion(String(rawFace).trim())}`
    : null;

  let resolvedAvatar: string | null = fallback;

  if (rawUserAvatar && isManualPhoto(rawUserAvatar)) {
    const trimmed = rawUserAvatar.trim();
    if (isInlineBase64Image(trimmed) || isLocalAvatarPath(trimmed)) {
      resolvedAvatar = `${photoEndpoint}?source=manual&v=${computeAvatarVersion(trimmed)}`;
    } else {
      resolvedAvatar = trimmed;
    }
  } else if (facePhotoUrl) {
    resolvedAvatar = facePhotoUrl;
  } else if (rawUserAvatar && rawUserAvatar.trim() && rawUserAvatar !== 'null' && rawUserAvatar !== 'undefined') {
    const trimmed = rawUserAvatar.trim();
    if (isInlineBase64Image(trimmed) || isLocalAvatarPath(trimmed)) {
      resolvedAvatar = `${photoEndpoint}?source=manual&v=${computeAvatarVersion(trimmed)}`;
    } else {
      resolvedAvatar = trimmed;
    }
  }

  return { avatar: resolvedAvatar, facePhotoUrl };
}
