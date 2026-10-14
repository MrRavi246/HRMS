/**
 * Encrypt a biometric template (ISO 19794-2 minutiae or raw template string) using AES-256-GCM.
 * Formatted as: iv:authTag:ciphertext (base64-encoded)
 */
export declare function encryptBiometricTemplate(plaintext: string): string;
/**
 * Decrypt an AES-256-GCM encrypted biometric template.
 */
export declare function decryptBiometricTemplate(encryptedData: string): string;
