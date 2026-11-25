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

export function sanitizeAvatarUrl(
  avatar: string | null | undefined,
  entityId?: string | null,
  fallback: string | null = null
): string | null {
  if (!avatar || typeof avatar !== 'string') return fallback;
  const trimmed = avatar.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return fallback;

  if (isInlineBase64Image(trimmed)) {
    return entityId ? `/api/v1/employees/${entityId}/photo?source=manual` : fallback;
  }

  return trimmed;
}
