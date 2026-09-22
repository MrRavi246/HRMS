/**
 * Standard Hardware Abstraction Interface for Biometric Attendance Terminals
 * Supports facial recognition, fingerprint, RFID, and palm scanner devices.
 */
export interface DeviceConfig {
    id: string;
    name: string;
    model: string;
    ipAddress?: string;
    port?: number;
    apiKey?: string;
    location: string;
    status: 'active' | 'offline' | 'maintenance';
}
export interface RawBiometricLog {
    deviceLogId: string;
    employeeCode: string;
    timestamp: string;
    punchType: 'in' | 'out' | 'auto';
    verificationMode: 'face' | 'fingerprint' | 'rfid' | 'password';
    terminalId: string;
    terminalLocation?: string;
    confidenceScore?: number;
}
export interface DeviceStatusReport {
    online: boolean;
    model: string;
    ipAddress?: string;
    lastSyncAt?: string;
    pendingRecordsCount: number;
    statusMessage: string;
}
export interface BiometricProvider {
    readonly providerName: string;
    readonly supportedModels: string[];
    /**
     * Health and connectivity check to the biometric controller or cloud relay
     */
    getDeviceStatus(deviceConfig: DeviceConfig): Promise<DeviceStatusReport>;
    /**
     * Pull raw attendance logs generated since a specified timestamp
     */
    fetchLogs(deviceConfig: DeviceConfig, sinceTimestamp?: Date): Promise<RawBiometricLog[]>;
    /**
     * Push newly onboarded or updated employees into device local memory
     */
    syncEmployees(deviceConfig: DeviceConfig, employees: {
        employeeCode: string;
        name: string;
        rfidCardNumber?: string;
    }[]): Promise<{
        syncedCount: number;
        errors: string[];
    }>;
}
