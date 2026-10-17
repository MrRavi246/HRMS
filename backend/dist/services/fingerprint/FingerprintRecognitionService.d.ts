import { FacePunchType } from '../../utils/facePunchRules.js';
export interface MinutiaePoint {
    x: number;
    y: number;
    theta: number;
    type?: number;
    quality?: number;
}
export interface DecodedTemplate {
    width: number;
    height: number;
    minutiae: MinutiaePoint[];
}
export interface FingerMatchCandidate {
    employeeId: string;
    employeeCode: string;
    name: string;
    fingerIndex: number;
    fingerName: string;
    score: number;
}
export interface FingerMatchResult {
    matched: boolean;
    score: number;
    threshold: number;
    employee?: {
        id: string;
        employeeCode: string;
        name: string;
        department?: string;
        designation?: string;
    };
    finger?: {
        index: number;
        name: string;
    };
    message: string;
}
export declare class FingerprintRecognitionService {
    private static readonly MATCH_THRESHOLD;
    private static readonly DUPLICATE_THRESHOLD;
    /**
     * Parse an ISO/IEC 19794-2 or ANSI-378 binary/base64 minutiae template into structured points.
     */
    static parseTemplate(rawTemplate: string | Buffer): DecodedTemplate;
    /**
     * Compute minutiae matching score between candidate template and enrolled template.
     */
    static compareMinutiae(t1: DecodedTemplate, t2: DecodedTemplate): number;
    /**
     * 1:N Matching: Match a captured template against all company enrolled fingerprints.
     */
    static matchFingerprint(companyId: string, candidateTemplateRaw: string | Buffer): Promise<FingerMatchResult>;
    /**
     * Match & Punch: Matches candidate template 1:N and automatically marks attendance punch.
     */
    static matchAndPunch(payload: {
        companyId: string;
        template?: string | Buffer;
        employeeId?: string;
        deviceId?: string;
        deviceName?: string;
        location?: string;
        source?: 'fingerprint_usb' | 'fingerprint_phone';
    }): Promise<{
        success: boolean;
        matched: boolean;
        message: string;
        score?: undefined;
        isCooldown?: undefined;
        type?: undefined;
        punchType?: undefined;
        punchNumber?: undefined;
        punchTime?: undefined;
        punchTimeDisplay?: undefined;
        employee?: undefined;
        todayPunches?: undefined;
        confidence?: undefined;
    } | {
        success: boolean;
        matched: boolean;
        message: string;
        score: number;
        isCooldown?: undefined;
        type?: undefined;
        punchType?: undefined;
        punchNumber?: undefined;
        punchTime?: undefined;
        punchTimeDisplay?: undefined;
        employee?: undefined;
        todayPunches?: undefined;
        confidence?: undefined;
    } | {
        success: boolean;
        matched: boolean;
        isCooldown: boolean;
        type: string;
        punchType: "CHECK_IN" | "CHECK_OUT";
        punchNumber: number;
        punchTime: string;
        punchTimeDisplay: string;
        employee: {
            id: string;
            employeeCode: string;
            name: string;
            department: string;
            designation: string;
        };
        todayPunches: {
            type: FacePunchType;
            time: string;
        }[];
        confidence: number;
        message: string;
        score?: undefined;
    } | {
        success: boolean;
        matched: boolean;
        type: string;
        punchType: "CHECK_IN" | "CHECK_OUT";
        punchNumber: number;
        punchTime: string;
        punchTimeDisplay: string;
        employee: {
            id: string;
            employeeCode: string;
            name: string;
            department: string;
            designation: string;
        };
        todayPunches: {
            type: FacePunchType;
            time: string;
        }[];
        confidence: number;
        message: string;
        score?: undefined;
        isCooldown?: undefined;
    }>;
    /**
     * Enroll Fingerprint: Encrypts and stores finger template with duplicate check.
     */
    static enrollFingerprint(payload: {
        companyId: string;
        employeeId: string;
        fingerIndex: number;
        fingerName: string;
        template: string | Buffer;
        qualityScore?: number;
        consentGiven: boolean;
        enrolledBy?: string;
    }): Promise<{
        success: boolean;
        enrollmentId: string;
        employeeId: string;
        fingerIndex: number;
        fingerName: string;
        message: string;
    }>;
    /**
     * Delete enrollment for an employee (one finger or all fingers).
     */
    static deleteEnrollment(companyId: string, employeeId: string, fingerIndex?: number, deletedBy?: string): Promise<{
        success: boolean;
        deletedCount: number;
        message: string;
    }>;
    /**
     * List all enrolled employees with finger counts (never exposes biometric templates).
     */
    static getEnrolledList(companyId: string): Promise<any[]>;
    /**
     * Aggregated fingerprint metrics for HR Dashboard.
     */
    static getSummary(companyId: string): Promise<{
        totalEmployees: number;
        enrolledCount: number;
        unenrolledCount: number;
        coveragePercentage: number;
        totalPunches: number;
    }>;
}
