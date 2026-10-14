import crypto from 'crypto';
import { env } from '../config/env.js';
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96 bits recommended for GCM
const AUTH_TAG_LENGTH = 16;
/**
 * Derive a consistent 256-bit key from environment secret
 */
function getDerivedKey() {
    const secret = process.env.BIOMETRIC_ENCRYPTION_KEY || env.JWT_SECRET;
    if (!secret) {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('[Security Error] BIOMETRIC_ENCRYPTION_KEY or JWT_SECRET must be configured in environment in production.');
        }
        return crypto.createHash('sha256').update('cmk-hrms-biometric-secure-key-2026').digest();
    }
    return crypto.createHash('sha256').update(secret).digest();
}
/**
 * Encrypt a biometric template (ISO 19794-2 minutiae or raw template string) using AES-256-GCM.
 * Formatted as: iv:authTag:ciphertext (base64-encoded)
 */
export function encryptBiometricTemplate(plaintext) {
    if (!plaintext)
        return '';
    const key = getDerivedKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const ciphertext = Buffer.concat([
        cipher.update(plaintext, 'utf8'),
        cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`;
}
/**
 * Decrypt an AES-256-GCM encrypted biometric template.
 */
export function decryptBiometricTemplate(encryptedData) {
    if (!encryptedData)
        return '';
    const parts = encryptedData.split(':');
    if (parts.length !== 3) {
        // If not in iv:authTag:ciphertext format, assume legacy unencrypted or invalid
        return encryptedData;
    }
    const [ivB64, authTagB64, cipherB64] = parts;
    const key = getDerivedKey();
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(authTagB64, 'base64');
    const ciphertext = Buffer.from(cipherB64, 'base64');
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
    ]);
    return decrypted.toString('utf8');
}
