export interface ParsedEducation {
    degree: string;
    institute?: string;
    year?: string;
}
export interface ParsedResumeResult {
    name: string;
    email: string;
    phone: string;
    phoneNormalized: string;
    skills: string[];
    totalExperienceYears: number;
    currentDesignation?: string;
    currentLocation?: string;
    education: ParsedEducation[];
    currentCtc?: number;
    expectedCtc?: number;
    noticePeriodDays?: number;
    resumeText: string;
    parseStatus: 'parsed' | 'partial' | 'failed' | 'manual';
    parseConfidence: number;
    parseNotes?: string;
    needsReview: boolean;
}
export interface ResumeEnricher {
    enrich(candidateData: ParsedResumeResult): Promise<ParsedResumeResult>;
}
export declare class NoOpResumeEnricher implements ResumeEnricher {
    enrich(candidateData: ParsedResumeResult): Promise<ParsedResumeResult>;
}
export declare class ResumeParserService {
    private static enricher;
    static setEnricher(enricher: ResumeEnricher): void;
    /**
     * Extracts raw text from Buffer based on file extension and MIME type.
     */
    static extractRawText(buffer: Buffer, originalName: string, mimeType?: string): Promise<string>;
    /**
     * Main entry point to parse a resume buffer.
     */
    static parseResumeBuffer(buffer: Buffer, originalName: string, mimeType?: string): Promise<ParsedResumeResult>;
    /**
     * Pure deterministic extraction engine operating on text strings.
     */
    static parseResumeText(rawText: string, fallbackFileName?: string): ParsedResumeResult;
    /**
     * Extracts Indian phone numbers, supporting +91, 0, or plain 10 digits starting with 6-9.
     */
    private static extractIndianPhone;
    /**
     * Name extraction heuristic examining prominent header lines.
     */
    private static extractName;
    private static cleanName;
    private static deriveNameFromEmail;
    private static deriveNameFromFileName;
    /**
     * Extracts total experience in years.
     */
    private static extractExperienceYears;
    /**
     * Extracts degrees and educational qualifications.
     */
    private static extractEducation;
    /**
     * Extracts current or most recent designation.
     */
    private static extractCurrentDesignation;
    /**
     * Extracts location from major Indian cities list.
     */
    private static extractLocation;
    /**
     * Extracts CTC figures and Notice Period.
     */
    private static extractCtcAndNotice;
}
