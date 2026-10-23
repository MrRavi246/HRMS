/**
 * Tokenizes text into normalized word tokens, filtering out punctuation and stop words.
 */
export declare function tokenizeText(text: string): string[];
/**
 * Computes cosine similarity between two text strings using term frequencies.
 * Returns a float between 0.0 and 1.0.
 */
export declare function computeCosineSimilarity(textA: string, textB: string): number;
export interface CandidateMatchingInput {
    id: string;
    name: string;
    role?: string | null;
    currentDesignation?: string | null;
    currentLocation?: string | null;
    totalExperienceYears?: number | null;
    skills?: string[] | any;
    education?: Array<{
        degree?: string;
        institute?: string;
        year?: string;
    }> | any;
    resumeText?: string | null;
}
export interface JobMatchingInput {
    id: string;
    title: string;
    department?: string | null;
    location?: string | null;
    description?: string | null;
    requiredSkills?: string[] | any;
    preferredSkills?: string[] | any;
    minExperienceYears?: number | null;
    maxExperienceYears?: number | null;
    educationRequired?: string | null;
}
export interface MatchScoreBreakdown {
    requiredSkillsScore: number;
    matchedRequired: string[];
    missingRequired: string[];
    preferredSkillsScore: number;
    matchedPreferred: string[];
    missingPreferred: string[];
    experienceScore: number;
    experience: {
        candidate: number | null;
        min: number | null;
        max: number | null;
        fit: 'perfect' | 'under' | 'over' | 'unknown';
    };
    similarityScore: number;
    educationScore: number;
    educationMatch: boolean;
    locationScore: number;
    locationMatch: boolean;
}
export interface CandidateMatchResult {
    candidateId: string;
    overallScore: number;
    breakdown: MatchScoreBreakdown;
    derivedFromJd?: boolean;
}
/**
 * Pure function: Evaluates match between a single job and candidate.
 * Deterministic and explainable (0 to 100 points).
 */
export declare function evaluateCandidateMatch(job: JobMatchingInput, candidate: CandidateMatchingInput): CandidateMatchResult;
export interface GetJobMatchesParams {
    jobId: string;
    companyId: string;
    minScore?: number;
    limit?: number;
    page?: number;
    includeApplied?: boolean;
    location?: string;
    minExp?: number;
    maxExp?: number;
}
export declare class JobMatchingService {
    /**
     * Evaluates and ranks all candidates for a given job opening.
     * Efficiently executes in memory with lean DB projection.
     */
    static getJobMatches(params: GetJobMatchesParams): Promise<{
        job: {
            id: string;
            title: string;
            department: string;
            location: string;
            requiredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
            preferredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
            minExperienceYears: number | null;
            maxExperienceYears: number | null;
            educationRequired: string | null;
        };
        matches: {
            candidateId: string;
            candidate: any;
            overallScore: number;
            stage?: string;
            applicationId?: string;
            callStatus?: string;
            canScheduleInterview?: boolean;
            breakdown: MatchScoreBreakdown;
            derivedFromJd?: boolean;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
}
