export declare const SFACE_COSINE_THRESHOLD = 0.363;
export interface FaceQualityResult {
    isValid: boolean;
    faceDetected: boolean;
    faceCount: number;
    qualityScore: number;
    brightness: number;
    feedback: string;
    box?: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
}
export interface ExtractedFaceResult {
    embedding: number[];
    quality: FaceQualityResult;
    confidence: number;
}
export interface FaceMatchOutput {
    matched: boolean;
    employee?: {
        id: string;
        employeeId: string;
        employeeCode: string;
        name: string;
        department: string;
        designation: string;
        avatar?: string | null;
    };
    confidence?: number;
    rawSimilarity?: number;
    message?: string;
    quality?: FaceQualityResult;
}
export interface KioskPunchOutput {
    success: boolean;
    matched: boolean;
    employee?: {
        id: string;
        employeeId: string;
        employeeCode: string;
        name: string;
        department: string;
        designation: string;
        avatar?: string | null;
    };
    punchType?: 'in' | 'out';
    punchTime?: string;
    attendanceId?: string;
    confidence?: number;
    rawSimilarity?: number;
    message: string;
}
export declare class FaceRecognitionService {
    private static yunetSession;
    private static sfaceSession;
    private static initPromise;
    /**
     * Lazily loads and caches the production ONNX sessions (YuNet + SFace)
     */
    private static getSessions;
    /**
     * Estimates 2D similarity transform (Umeyama) from 5 detected facial landmarks
     * to canonical reference landmarks at 112x112
     */
    private static estimateSimilarityTransform;
    /**
     * Warps image using affine inverse mapping to canonical 112x112 NCHW BGR tensor
     */
    private static warpAffine112;
    /**
     * Diagnostic logger: logs summary of embedding without leaking biometric data
     */
    private static logEmbeddingDiagnostics;
    /**
     * Parses stored faceDescriptor JSON from MySQL FaceEnrollment.faceDescriptor.
     * Supports:
     * 1. Single 128D array: [v0, v1, ...]
     * 2. Multi-sample array: [[v0, ...], [v0, ...]]
     * 3. Envelope object: { descriptors: [[...]], count: 3 }
     */
    static parseStoredDescriptors(rawJson: string): number[][];
    /**
     * Core detection, alignment, quality checking, and embedding pipeline
     */
    static extractFace(imageInput: string | Buffer): Promise<ExtractedFaceResult>;
    /**
     * Extract a normalized 128-dimensional biometric feature descriptor
     */
    static extractDescriptor(imageInput: string | Buffer): Promise<number[]>;
    /**
     * Compute Cosine Similarity between two L2-normalized vectors:
     * sim = dot(A, B)
     * Mathematical range: -1.0 to 1.0 (Identical face: ~1.0, Same person different captures: 0.65-0.95, Different: < 0.25)
     */
    static computeSimilarity(v1: number[], v2: number[]): number;
    /**
     * Enroll or update face biometrics for an existing employee.
     * Supports multiple sample captures (Step 14).
     */
    static enrollFace(params: {
        companyId: string;
        employeeId: string;
        faceImage: string | Buffer;
        additionalImages?: (string | Buffer)[];
        enrolledBy?: string;
    }): Promise<{
        success: boolean;
        enrollmentId: string;
        employeeId: string;
        employeeName: string;
        employeeCode: string;
        samplesCount: number;
    }>;
    /**
     * Identify a face without marking attendance (used in Admin Enrollment to verify if face already exists)
     */
    static matchFace(companyId: string, faceImage: string | Buffer): Promise<FaceMatchOutput>;
    /**
     * Match face and automatically record attendance punch in HRMS
     */
    static matchAndPunch(params: {
        companyId: string;
        faceImage: string | Buffer;
        deviceId?: string;
        deviceName?: string;
        location?: string;
    }): Promise<KioskPunchOutput>;
    /**
     * Provision a new Employee and immediately link their Face in one single atomic transaction.
     */
    static createEmployeeAndEnroll(params: {
        companyId: string;
        name: string;
        email: string;
        phone?: string;
        department?: string;
        designation?: string;
        branch?: string;
        faceImage: string | Buffer;
        additionalImages?: (string | Buffer)[];
        enrolledBy?: string;
    }): Promise<{
        success: boolean;
        employee: {
            id: string;
            employeeId: string;
            employeeCode: string;
            name: string;
            email: string;
            department: string;
            designation: string;
            avatar: string | null;
        };
        enrollmentId: string;
    }>;
    /**
     * Delete face enrollment for an employee
     */
    static unenrollFace(companyId: string, employeeId: string): Promise<{
        success: boolean;
    }>;
    /**
     * List all employees with face enrollment status
     */
    static listEnrolledEmployees(companyId: string): Promise<{
        enrollmentId: string;
        employeeId: string;
        employeeCode: string;
        name: string;
        department: string;
        designation: string;
        avatar: string | null;
        totalPunches: number;
        lastPunchAt: Date | null;
        enrolledAt: Date;
        enrolledBy: string | null;
    }[]>;
}
