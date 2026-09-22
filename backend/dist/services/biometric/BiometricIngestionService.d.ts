import { RawBiometricLog } from './BiometricProvider.interface.js';
export interface IngestionResult {
    totalReceived: number;
    successfullyIngested: number;
    duplicatePunchesSkipped: number;
    unrecognizedEmployees: string[];
    errors: string[];
}
export declare class BiometricIngestionService {
    /**
     * Ingest raw punch records from any biometric device or webhook payload
     * Features:
     * 1. Employee resolution by corporate employeeCode
     * 2. IST (Asia/Kolkata) date normalization
     * 3. 5-minute rapid duplicate punch protection
     * 4. Automatic first-punch-as-in and last-punch-as-out resolution
     */
    static ingestLogs(companyId: string, logs: RawBiometricLog[]): Promise<IngestionResult>;
}
