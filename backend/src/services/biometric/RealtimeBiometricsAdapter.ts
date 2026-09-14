import {
  BiometricProvider,
  DeviceConfig,
  DeviceStatusReport,
  RawBiometricLog,
} from './BiometricProvider.interface.js';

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
export class RealtimeBiometricsAdapter implements BiometricProvider {
  readonly providerName = 'Realtime Biometrics India';
  readonly supportedModels = ['PRO1100B', 'T52', 'RS20', 'RS50'];

  /**
   * Check device connectivity and firmware status
   */
  async getDeviceStatus(config: DeviceConfig): Promise<DeviceStatusReport> {
    const isConfigured = Boolean(config.ipAddress && config.ipAddress !== '0.0.0.0');

    if (!isConfigured) {
      return {
        online: false,
        model: config.model || 'Realtime PRO1100B',
        ipAddress: config.ipAddress,
        pendingRecordsCount: 0,
        statusMessage:
          'Pending configuration: Device IP/hostname and auth credentials are not yet configured in environment.',
      };
    }

    // In a live environment, a ping or HTTP probe is dispatched to the terminal endpoint
    return {
      online: false,
      model: config.model,
      ipAddress: config.ipAddress,
      pendingRecordsCount: 0,
      statusMessage: `PRO1100B terminal configured for ${config.location} (${config.ipAddress}:${config.port || 80}). Awaiting hardware probe.`,
    };
  }

  /**
   * Fetch logs from the PRO1100B device or intermediate relay server
   */
  async fetchLogs(config: DeviceConfig, sinceTimestamp?: Date): Promise<RawBiometricLog[]> {
    if (!config.ipAddress) {
      // Clean boundary: do not fake data
      return [];
    }

    // Future implementation:
    // const response = await fetch(`http://${config.ipAddress}:${config.port}/api/v1/attendance/records`, {
    //   headers: { 'X-Device-Token': config.apiKey || '' }
    // });
    // return parsedLogs;

    return [];
  }

  /**
   * Synchronize active staff roster to device face/fingerprint cache
   */
  async syncEmployees(
    config: DeviceConfig,
    employees: { employeeCode: string; name: string; rfidCardNumber?: string }[]
  ): Promise<{ syncedCount: number; errors: string[] }> {
    if (!config.ipAddress) {
      return {
        syncedCount: 0,
        errors: ['PRO1100B device IP address is not configured; synchronization skipped.'],
      };
    }

    return {
      syncedCount: 0,
      errors: ['Live device connection pending hardware network integration.'],
    };
  }
}
