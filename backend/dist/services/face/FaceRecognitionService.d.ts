export declare const SFACE_COSINE_THRESHOLD: number;
export declare const SFACE_MATCH_MARGIN: number;
export declare const SFACE_DUPLICATE_THRESHOLD: number;
export interface FaceQualityResult {
    isValid: boolean;
    faceDetected: boolean;
    faceCount: number;
    qualityScore: number;
    brightness: number;
    sharpness?: number;
    feedback: string;
    box?: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
}
export interface ExtractedFaceTiming {
    imageDecode: number;
    yuNet: number;
    alignment: number;
    sFace: number;
    total: number;
}
export interface ExtractedFaceResult {
    embedding: number[];
    quality: FaceQualityResult;
    confidence: number;
    timing?: ExtractedFaceTiming;
}
export interface ServerFaceDiagnostics {
    modelVersion: string;
    detectionConfidence: number;
    faceWidth: number;
    faceHeight: number;
    brightness: number;
    sharpness?: number;
    similarityScore: number;
    configuredThreshold: number;
    matched: boolean;
    isAmbiguous?: boolean;
    marginGap?: number;
    secondBestScore?: number;
    secondBestEmployee?: string;
    processingTimeMs: number;
}
export interface FaceMatchOutput {
    matched: boolean;
    isAmbiguous?: boolean;
    marginGap?: number;
    secondBest?: {
        employeeId: string;
        employeeCode: string;
        name: string;
        score: number;
    };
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
    diagnostics?: ServerFaceDiagnostics;
}
export interface TodayPunchItem {
    type: string;
    time: string;
}
export interface KioskPunchOutput {
    success: boolean;
    matched: boolean;
    isAmbiguous?: boolean;
    marginGap?: number;
    secondBest?: {
        employeeId: string;
        employeeCode: string;
        name: string;
        score: number;
    };
    employee?: {
        id: string;
        employeeId: string;
        employeeCode: string;
        name: string;
        department: string;
        designation: string;
        avatar?: string | null;
    };
    punchType?: string;
    type?: 'in' | 'out' | string;
    punchNumber?: number;
    punchTime?: string;
    punchTimeDisplay?: string;
    todayPunches?: TodayPunchItem[];
    shift?: {
        name: string;
        inTime: string;
        outTime: string;
    };
    late?: boolean;
    earlyLeave?: boolean;
    alreadyCompleted?: boolean;
    isCooldown?: boolean;
    attendanceId?: string;
    punchLogId?: string;
    confidence?: number;
    rawSimilarity?: number;
    message: string;
    diagnostics?: ServerFaceDiagnostics;
}
export declare class FaceRecognitionService {
    private static yunetSession;
    private static sfaceSession;
    private static initPromise;
    private static activeInferenceJobs;
    private static waitingInferenceJobs;
    private static readonly MAX_WAITING_INFERENCE_JOBS;
    private static inferenceQueue;
    /**
     * Promise-based mutex/queue ensuring only ONE face detection/embedding job runs at a time.
     * If more than 3 jobs are waiting, rejects the extra request with HTTP 429.
     */
    static runWithInferenceMutex<T>(job: () => Promise<T>): Promise<T>;
    /**
     * Lazily loads and caches the production ONNX sessions (YuNet + SFace)
     */
    private static getSessions;
    /**
     * Warm up ONNX runtime sessions at server startup
     */
    static warmup(): Promise<void>;
    /**
     * Enforces a strict server-side timeout on asynchronous face processing operations
     */
    static withTimeout<T>(promise: Promise<T>, timeoutMs: number, errorMsg: string): Promise<T>;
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
     * Robust multi-format image decoder supporting JPEG and PNG buffers
     */
    static decodeImageBuffer(buffer: Buffer): {
        width: number;
        height: number;
        data: Uint8Array | Buffer;
    };
    /**
     * Serialized face extraction entrypoint protected by the inference mutex/queue
     */
    static extractFace(imageInput: string | Buffer): Promise<ExtractedFaceResult>;
    /**
     * Core detection, alignment, quality checking, and embedding pipeline
     */
    private static doExtractFace;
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
     * Validate a single face photo sample for guided enrollment.
     * Checks decoding, single face, minimum size, lighting, and SFace embedding extractability.
     * Does NOT query the database or perform company-wide matching.
     */
    static validateSample(image: string | Buffer): Promise<{
        valid: boolean;
        reason?: string;
        message: string;
        faceCount: number;
        quality?: FaceQualityResult;
    }>;
    /**
     * Enroll or update face biometrics for an existing employee.
     * Supports multiple sample captures (Step 14) and guided multi-angle enrollment with strict timeout guard.
     */
    static enrollFace(params: {
        companyId?: string;
        employeeId: string;
        faceImage?: string | Buffer;
        primaryImage?: string | Buffer;
        additionalImages?: (string | Buffer)[];
        angles?: {
            front?: string | Buffer;
            left?: string | Buffer;
            right?: string | Buffer;
            variation?: string | Buffer;
        };
        enrolledBy?: string;
        signal?: AbortSignal;
    }): Promise<{
        success: boolean;
        enrollmentId: string;
        employeeId: string;
        employeeName: string;
        employeeCode: string;
        samplesProcessed: number;
        samples: Record<string, {
            success: boolean;
            reason?: string;
            message?: string;
        }>;
        processingTimeMs: number;
        modelVersion: string;
    }>;
    private static doEnrollFace;
    /**
     * Identify a face without marking attendance (used in Admin Enrollment to verify if face already exists)
     */
    static matchFace(companyId: string, faceImage: string | Buffer): Promise<FaceMatchOutput>;
    /**
     * Match face and automatically record attendance punch in HRMS with 4-punch automatic workflow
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
     * Enforces server timeout limit (30s) and logs timing profile.
     */
    static createEmployeeAndEnroll(params: {
        companyId: string;
        name: string;
        email: string;
        phone?: string;
        department?: string;
        designation?: string;
        branch?: string;
        faceImage?: string | Buffer;
        additionalImages?: (string | Buffer)[];
        angles?: {
            front?: string | Buffer;
            left?: string | Buffer;
            right?: string | Buffer;
            variation?: string | Buffer;
        };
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
        samplesProcessed: number;
        processingTimeMs: number;
        modelVersion: string;
    }>;
    private static doCreateEmployeeAndEnroll;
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
        email: string;
        department: string;
        designation: string;
        branch: string;
        avatar: string;
        profileImage: string;
        facePhotoUrl: string;
        confidenceThreshold: number;
        totalPunches: number;
        lastPunchAt: Date | null;
        enrolledAt: Date;
        enrolledBy: string | null;
    }[]>;
    /**
     * Kiosk Fallback Identification: Employee Code + PIN punch (Step 3 safeguard)
     * Ensures that poor lighting or face recognition failure never forces an employee into a wrong punch.
     */
    static recordFallbackPunch(params: {
        companyId: string;
        employeeCode: string;
        pin: string;
        deviceId?: string;
        deviceName?: string;
        location?: string;
    }): Promise<KioskPunchOutput>;
    /**
     * Biometric Data Integrity Auditor (Step 5 safeguard)
     * Scans all stored embeddings to detect duplicate or near-identical vectors without auto-deleting.
     */
    static auditBiometrics(companyId: string): Promise<{
        companyId: string;
        totalEnrolled: number;
        thresholds: {
            matchThreshold: number;
            marginRequired: number;
            duplicateThreshold: number;
        };
        duplicatePairsCount: number;
        duplicatePairs: {
            emp1: {
                id: string;
                code: string;
                name: string;
            };
            emp2: {
                id: string;
                code: string;
                name: string;
            };
            cosineSimilarity: number;
            isExactDuplicate: boolean;
            riskLevel: "CRITICAL" | "HIGH" | "MODERATE";
        }[];
        flaggedEmployeesCount: number;
        flaggedEmployeeIds: string[];
        summary: string;
    }>;
    /**
     * Safe remediation tool: Cleans synthetic/duplicated face embeddings (keeps all employee data intact)
     */
    static cleanupDuplicateEnrollments(params: {
        companyId: string;
        employeeIds?: string[];
        resetAllDuplicates?: boolean;
    }): Promise<{
        count: number;
        message: string;
        success?: undefined;
        cleanedCount?: undefined;
        affectedEmployeeIds?: undefined;
    } | {
        success: boolean;
        cleanedCount: number;
        affectedEmployeeIds: string[];
        message: string;
        count?: undefined;
    }>;
    /**
     * Face Punch Review & Audit (Step 4 safeguard)
     */
    static listPunchReview(companyId: string, limit?: number): Promise<{
        id: string;
        employeeId: string | null;
        employeeCode: string;
        employeeName: string;
        punchDateTime: Date;
        direction: string;
        punchType: string | null;
        source: string | null;
        deviceId: string;
        matchScore: any;
        marginGap: any;
        secondBest: {
            name: any;
            score: any;
        } | null;
        isSuspicious: boolean;
        attendanceId: string | null;
    }[]>;
    /**
     * Reassign or delete a false attendance punch
     */
    static reassignPunch(params: {
        companyId: string;
        punchLogId: string;
        targetEmployeeId?: string;
        reason: string;
        deleteOnly?: boolean;
        adminName?: string;
    }): Promise<{
        success: boolean;
        action: string;
        message: string;
        reassignedFrom?: undefined;
        reassignedTo?: undefined;
    } | {
        success: boolean;
        action: string;
        reassignedFrom: string;
        reassignedTo: string;
        message: string;
    }>;
}
