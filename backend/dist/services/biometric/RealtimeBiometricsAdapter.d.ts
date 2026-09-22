import { BiometricProvider, DeviceConfig, DeviceStatusReport, RawBiometricLog } from './BiometricProvider.interface.js';
/**
 * Realtime Biometrics PRO1100B Hardware Adapter
 *
 * Designed for the Realtime Biometrics PRO1100B facial recognition & fingerprint terminal.
 * Supported integration protocols:
 * 1. Push SDK (HTTP/HTTPS Webhook POST from device)
 * 2. Pull / Polling REST API from on-premise device controller or cloud gateway
 * 3. TCP/IP Socket communication via relay daemon
 *
 * NOTE: External network communication is cleanly abstracted here.
 * Live device synchronization will activate once production device IP, port,
 * and API credentials are provided in the environment configuration.
 */
export declare class RealtimeBiometricsAdapter implements BiometricProvider {
    readonly providerName = "Realtime Biometrics India";
    readonly supportedModels: string[];
    /**
     * Check device connectivity and firmware status
     */
    getDeviceStatus(config: DeviceConfig): Promise<DeviceStatusReport>;
    /**
     * Fetch logs from the PRO1100B device or intermediate relay server
     */
    fetchLogs(config: DeviceConfig, sinceTimestamp?: Date): Promise<RawBiometricLog[]>;
    /**
     * Synchronize active staff roster to device face/fingerprint cache
     */
    syncEmployees(config: DeviceConfig, employees: {
        employeeCode: string;
        name: string;
        rfidCardNumber?: string;
    }[]): Promise<{
        syncedCount: number;
        errors: string[];
    }>;
}
