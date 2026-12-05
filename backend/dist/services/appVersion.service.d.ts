export interface UpdateAppVersionDto {
    platform: 'ANDROID' | 'IOS' | string;
    latestVersion: string;
    minimumSupportedVersion: string;
    forceUpdate?: boolean;
    updateUrl: string;
    title?: string;
    message?: string;
    isActive?: boolean;
}
export declare class AppVersionService {
    /**
     * Retrieves active version configuration for a given platform.
     * Public endpoint - read-only.
     */
    static getPublicVersion(platformParam?: string, clientVersion?: string): Promise<{
        id: string;
        platform: string;
        latestVersion: string;
        minimumSupportedVersion: string;
        minSupportedVersion: string;
        forceUpdate: boolean;
        updateUrl: string;
        storeUrl: string;
        title: string;
        message: string;
        isActive: boolean;
        isUpdateRequired: boolean;
        isUpdateAvailable: boolean;
        updatedAt: Date;
    }>;
    /**
     * Retrieves all platform version configurations for authorized admins.
     */
    static getAllVersions(): Promise<{
        message: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        platform: string;
        title: string;
        latestVersion: string;
        minimumSupportedVersion: string;
        forceUpdate: boolean;
        updateUrl: string;
    }[]>;
    /**
     * Updates or creates version configuration for a platform.
     * Admin-only with input validation and audit logging.
     */
    static updateVersion(actorUser: {
        id: string;
        role: string;
        companyId?: string;
    }, dto: UpdateAppVersionDto, reqMeta?: {
        ip?: string;
        userAgent?: string;
    }): Promise<{
        message: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        platform: string;
        title: string;
        latestVersion: string;
        minimumSupportedVersion: string;
        forceUpdate: boolean;
        updateUrl: string;
    }>;
}
