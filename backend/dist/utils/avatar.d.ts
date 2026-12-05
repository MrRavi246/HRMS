export declare const DEFAULT_AVATAR_URL = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80";
/**
 * Deterministic short SHA-256 content hash for cache-busting avatar URLs.
 */
export declare function computeAvatarVersion(value: string): string;
export declare function isManualPhoto(avatar: string | null | undefined): boolean;
/**
 * Avatar sanitization utility for JSON API responses.
 * Prevents large inline `data:` or raw base64 strings in `users.avatar`
 * from bloating list/detail payloads and triggering HTTP/2 or proxy resets.
 */
export declare function isInlineBase64Image(avatar: string | null | undefined): boolean;
export declare function sanitizeAvatarUrl(avatar: string | null | undefined, entityId?: string | null, fallback?: string | null): string | null;
export interface CanonicalAvatarInput {
    id: string;
    userAvatar?: string | null;
    user?: {
        avatar?: string | null;
    } | null;
    facePhotoUrl?: string | null;
    faceEnrollment?: {
        id?: string | null;
        facePhotoUrl?: string | null;
        updatedAt?: Date | null;
    } | null;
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
export declare function resolveCanonicalEmployeeAvatar(emp: CanonicalAvatarInput, apiBase?: string, fallback?: string | null): {
    avatar: string | null;
    facePhotoUrl: string | null;
};
