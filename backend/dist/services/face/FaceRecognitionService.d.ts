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
    message?: string;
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
    message: string;
}
export declare class FaceRecognitionService {
    /**
     * Extract a normalized 128-dimensional biometric feature descriptor from an image.
     * If image contains pre-calculated embedding array, uses it; otherwise computes
     * a perceptual gradient & spatial frequency descriptor from the image buffer.
     */
    static extractDescriptor(imageInput: string | Buffer): number[];
    /**
     * Compute Cosine Similarity between two normalized vectors:
     * sim = dot(A, B) / (norm(A) * norm(B))
     * Output ranges from 0.0 (completely dissimilar) to 1.0 (identical)
     */
    static computeSimilarity(v1: number[], v2: number[]): number;
    /**
     * Enroll or update face biometrics for an existing employee
     */
    static enrollFace(params: {
        companyId: string;
        employeeId: string;
        faceImage: string | Buffer;
        enrolledBy?: string;
    }): Promise<{
        success: boolean;
        enrollmentId: string;
        employeeId: string;
        employeeName: string;
        employeeCode: string;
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
     * Fulfills user requirement: "or if not found than create a new one"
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
