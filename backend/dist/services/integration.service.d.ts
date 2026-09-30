export interface HeartbeatPayload {
    deviceId: string;
    agentVersion?: string;
    hostname?: string;
    osInfo?: string;
    pendingRecords?: number;
    recordsSynced?: number;
    agentStatus?: string;
}
export interface SyncRecordItem {
    sourceRecordId: string;
    employeeCode: string;
    logDateTime: string;
    direction?: 'In' | 'Out' | string;
    deviceSerialNumber?: string;
    deviceIpAddress?: string;
    deviceId?: string;
    raw?: any;
}
export interface SyncBatchPayload {
    deviceId: string;
    requestId: string;
    records: SyncRecordItem[];
    cursor?: string;
}
export declare class IntegrationService {
    /**
     * Register a new Local Sync Device and generate an integration API key
     */
    static registerDevice(companyId: string, deviceId: string, deviceName: string): Promise<{
        id: string;
        companyId: string;
        deviceId: string;
        deviceName: string;
        apiKeyPrefix: string;
        status: string;
        apiKey: string;
        createdAt: Date;
    }>;
    /**
     * Regenerate integration key for an existing device
     */
    static regenerateKey(companyId: string, idOrDeviceId: string): Promise<{
        deviceId: string;
        apiKey: string;
        apiKeyPrefix: string;
        message: string;
    }>;
    /**
     * Process heartbeat from local agent
     */
    static handleHeartbeat(device: {
        id: string;
        companyId: string;
        deviceId: string;
        syncRequested: boolean;
    }, payload: HeartbeatPayload): Promise<{
        success: boolean;
        serverTime: string;
        syncRequested: boolean;
        deviceId: string;
    }>;
    /**
     * Process an incremental batch of attendance logs from local SQL Server
     */
    static processSyncBatch(device: {
        id: string;
        companyId: string;
        deviceId: string;
        deviceName: string;
    }, payload: SyncBatchPayload): Promise<{
        success: boolean;
        requestId: string;
        received: number;
        inserted: number;
        duplicates: number;
        rejected: number;
        nextSyncCursor: string | null;
    }>;
    /**
     * List all registered devices for a tenant company
     */
    static listDevices(companyId: string): Promise<{
        id: string;
        deviceId: string;
        deviceName: string;
        apiKeyPrefix: string;
        status: string;
        connectionState: string;
        agentVersion: string;
        hostname: string;
        osInfo: string;
        ipAddress: string;
        lastSeenAt: Date | null;
        lastSuccessfulSyncAt: Date | null;
        recordsSynced: number;
        pendingRecords: number;
        unresolvedErrors: number;
        totalRuns: number;
        syncRequested: boolean;
        createdAt: Date;
    }[]>;
    /**
     * Get single device details
     */
    static getDevice(companyId: string, id: string): Promise<{
        connectionState: string;
        syncLogs: {
            status: string;
            id: string;
            companyId: string;
            createdAt: Date;
            completedAt: Date | null;
            deviceId: string;
            requestId: string;
            startedAt: Date;
            recordsReceived: number;
            recordsInserted: number;
            recordsDuplicate: number;
            recordsRejected: number;
            errorCount: number;
            errorMessage: string | null;
            cursorBefore: string | null;
            cursorAfter: string | null;
            integrationDeviceId: string | null;
        }[];
        syncErrors: {
            id: string;
            companyId: string;
            employeeCode: string | null;
            deviceId: string;
            errorMessage: string;
            integrationDeviceId: string | null;
            sourceRecordId: string | null;
            errorCode: string;
            rawData: string | null;
            receivedAt: Date;
            resolved: boolean;
            resolvedAt: Date | null;
            resolvedNotes: string | null;
            syncLogId: string | null;
        }[];
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        ipAddress: string | null;
        deviceId: string;
        deviceName: string;
        apiKeyHash: string;
        apiKeyPrefix: string;
        agentVersion: string | null;
        hostname: string | null;
        osInfo: string | null;
        lastSeenAt: Date | null;
        lastSuccessfulSyncAt: Date | null;
        recordsSynced: number;
        pendingRecords: number;
        lastError: string | null;
        syncRequested: boolean;
        syncRequestedAt: Date | null;
    }>;
    /**
     * Update device configuration
     */
    static updateDevice(companyId: string, id: string, data: {
        deviceName?: string;
        status?: string;
    }): Promise<{
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        ipAddress: string | null;
        deviceId: string;
        deviceName: string;
        apiKeyHash: string;
        apiKeyPrefix: string;
        agentVersion: string | null;
        hostname: string | null;
        osInfo: string | null;
        lastSeenAt: Date | null;
        lastSuccessfulSyncAt: Date | null;
        recordsSynced: number;
        pendingRecords: number;
        lastError: string | null;
        syncRequested: boolean;
        syncRequestedAt: Date | null;
    }>;
    /**
     * Delete integration device
     */
    static deleteDevice(companyId: string, id: string): Promise<{
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        ipAddress: string | null;
        deviceId: string;
        deviceName: string;
        apiKeyHash: string;
        apiKeyPrefix: string;
        agentVersion: string | null;
        hostname: string | null;
        osInfo: string | null;
        lastSeenAt: Date | null;
        lastSuccessfulSyncAt: Date | null;
        recordsSynced: number;
        pendingRecords: number;
        lastError: string | null;
        syncRequested: boolean;
        syncRequestedAt: Date | null;
    }>;
    /**
     * Signal device to execute sync immediately on next heartbeat
     */
    static requestSync(companyId: string, id: string): Promise<{
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        ipAddress: string | null;
        deviceId: string;
        deviceName: string;
        apiKeyHash: string;
        apiKeyPrefix: string;
        agentVersion: string | null;
        hostname: string | null;
        osInfo: string | null;
        lastSeenAt: Date | null;
        lastSuccessfulSyncAt: Date | null;
        recordsSynced: number;
        pendingRecords: number;
        lastError: string | null;
        syncRequested: boolean;
        syncRequestedAt: Date | null;
    }>;
    /**
     * Get sync logs with pagination and filters
     */
    static getSyncLogs(companyId: string, filters?: {
        deviceId?: string;
        status?: string;
        take?: number;
        skip?: number;
    }): Promise<{
        total: number;
        logs: {
            status: string;
            id: string;
            companyId: string;
            createdAt: Date;
            completedAt: Date | null;
            deviceId: string;
            requestId: string;
            startedAt: Date;
            recordsReceived: number;
            recordsInserted: number;
            recordsDuplicate: number;
            recordsRejected: number;
            errorCount: number;
            errorMessage: string | null;
            cursorBefore: string | null;
            cursorAfter: string | null;
            integrationDeviceId: string | null;
        }[];
    }>;
    /**
     * Get unmapped employee codes & failed sync records
     */
    static getSyncErrors(companyId: string, filters?: {
        deviceId?: string;
        resolved?: boolean;
        take?: number;
        skip?: number;
    }): Promise<{
        total: number;
        errors: {
            id: string;
            companyId: string;
            employeeCode: string | null;
            deviceId: string;
            errorMessage: string;
            integrationDeviceId: string | null;
            sourceRecordId: string | null;
            errorCode: string;
            rawData: string | null;
            receivedAt: Date;
            resolved: boolean;
            resolvedAt: Date | null;
            resolvedNotes: string | null;
            syncLogId: string | null;
        }[];
    }>;
    /**
     * Mark sync error as resolved
     */
    static resolveSyncError(companyId: string, id: string, notes?: string): Promise<{
        id: string;
        companyId: string;
        employeeCode: string | null;
        deviceId: string;
        errorMessage: string;
        integrationDeviceId: string | null;
        sourceRecordId: string | null;
        errorCode: string;
        rawData: string | null;
        receivedAt: Date;
        resolved: boolean;
        resolvedAt: Date | null;
        resolvedNotes: string | null;
        syncLogId: string | null;
    }>;
}
