/**
 * Avatar sanitization utility for JSON API responses.
 * Prevents large inline `data:` or raw base64 strings in `users.avatar`
 * from bloating list/detail payloads and triggering HTTP/2 or proxy resets.
 */
export declare function isInlineBase64Image(avatar: string | null | undefined): boolean;
export declare function sanitizeAvatarUrl(avatar: string | null | undefined, entityId?: string | null, fallback?: string | null): string | null;
