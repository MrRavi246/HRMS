import { prisma } from '../config/prisma.js';
import { getCanonicalSkill, areSkillsEquivalent, matchSkillsFromText, } from '../data/skills.js';
// Standard English stop words for TF-IDF tokenization
const STOP_WORDS = new Set([
    'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'aren',
    'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by',
    'can', 'cannot', 'could', 'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'few', 'for',
    'from', 'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him',
    'himself', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'me', 'more',
    'most', 'my', 'myself', 'no', 'nor', 'not', 'now', 'of', 'off', 'on', 'once', 'only', 'or', 'other',
    'our', 'ours', 'ourselves', 'out', 'over', 'own', 'same', 'she', 'should', 'so', 'some', 'such',
    'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they',
    'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was', 'we', 'were',
    'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'why', 'with', 'would', 'you', 'your',
    'yours', 'yourself', 'yourselves', 'will', 'etc', 'job', 'work', 'experience', 'responsible',
]);
/**
 * Tokenizes text into normalized word tokens, filtering out punctuation and stop words.
 */
export function tokenizeText(text) {
    if (!text)
        return [];
    return text
        .toLowerCase()
        .replace(/[^a-z0-9+#.\s]/g, ' ')
        .split(/\s+/)
        .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}
/**
 * Computes cosine similarity between two text strings using term frequencies.
 * Returns a float between 0.0 and 1.0.
 */
export function computeCosineSimilarity(textA, textB) {
    const tokensA = tokenizeText(textA);
    const tokensB = tokenizeText(textB);
    if (tokensA.length === 0 || tokensB.length === 0) {
        return 0;
    }
    const tfA = new Map();
    const tfB = new Map();
    for (const t of tokensA) {
        tfA.set(t, (tfA.get(t) || 0) + 1);
    }
    for (const t of tokensB) {
        tfB.set(t, (tfB.get(t) || 0) + 1);
    }
    let dotProduct = 0;
    for (const [term, freqA] of tfA.entries()) {
        const freqB = tfB.get(term);
        if (freqB) {
            dotProduct += freqA * freqB;
        }
    }
    let normA = 0;
    for (const count of tfA.values()) {
        normA += count * count;
    }
    let normB = 0;
    for (const count of tfB.values()) {
        normB += count * count;
    }
    if (normA === 0 || normB === 0)
        return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
/**
 * Normalizes an array or JSON string of skills into canonical skill strings.
 */
function normalizeCandidateSkills(skills, resumeText) {
    const result = new Set();
    let list = [];
    if (Array.isArray(skills)) {
        list = skills;
    }
    else if (typeof skills === 'string') {
        try {
            const parsed = JSON.parse(skills);
            if (Array.isArray(parsed))
                list = parsed;
            else
                list = [skills];
        }
        catch {
            list = [skills];
        }
    }
    for (const s of list) {
        if (typeof s === 'string' && s.trim()) {
            result.add(getCanonicalSkill(s.trim()));
        }
    }
    // Also include skills detected from resume text
    if (resumeText) {
        const textSkills = matchSkillsFromText(resumeText);
        for (const ts of textSkills) {
            result.add(getCanonicalSkill(ts));
        }
    }
    return result;
}
/**
 * Normalizes input skills (array or json string).
 */
function parseSkillArray(input) {
    if (!input)
        return [];
    if (Array.isArray(input)) {
        return input.map((s) => String(s).trim()).filter(Boolean);
    }
    if (typeof input === 'string') {
        try {
            const parsed = JSON.parse(input);
            if (Array.isArray(parsed))
                return parsed.map((s) => String(s).trim()).filter(Boolean);
            return [input.trim()];
        }
        catch {
            return [input.trim()];
        }
    }
    return [];
}
/**
 * Pure function: Evaluates match between a single job and candidate.
 * Deterministic and explainable (0 to 100 points).
 */
export function evaluateCandidateMatch(job, candidate) {
    const candidateSkills = normalizeCandidateSkills(candidate.skills, candidate.resumeText);
    // 1. Required Skills (Weight: 50)
    let rawRequired = parseSkillArray(job.requiredSkills);
    let derivedFromJd = false;
    // Fallback: If no structured required skills, derive from JD text
    if (rawRequired.length === 0 && job.description) {
        const jdSkills = matchSkillsFromText(job.description);
        if (jdSkills.length > 0) {
            rawRequired = jdSkills;
            derivedFromJd = true;
        }
    }
    const matchedRequired = [];
    const missingRequired = [];
    if (rawRequired.length > 0) {
        for (const req of rawRequired) {
            const canonicalReq = getCanonicalSkill(req);
            let found = false;
            for (const cs of candidateSkills) {
                if (areSkillsEquivalent(cs, canonicalReq)) {
                    found = true;
                    break;
                }
            }
            if (found) {
                matchedRequired.push(canonicalReq);
            }
            else {
                missingRequired.push(canonicalReq);
            }
        }
    }
    const requiredSkillsScore = rawRequired.length > 0
        ? Math.round((matchedRequired.length / rawRequired.length) * 50 * 10) / 10
        : 50; // Neutral full marks if job requires no specific skills
    // 2. Preferred Skills (Weight: 10)
    const rawPreferred = parseSkillArray(job.preferredSkills);
    const matchedPreferred = [];
    const missingPreferred = [];
    if (rawPreferred.length > 0) {
        for (const pref of rawPreferred) {
            const canonicalPref = getCanonicalSkill(pref);
            let found = false;
            for (const cs of candidateSkills) {
                if (areSkillsEquivalent(cs, canonicalPref)) {
                    found = true;
                    break;
                }
            }
            if (found) {
                matchedPreferred.push(canonicalPref);
            }
            else {
                missingPreferred.push(canonicalPref);
            }
        }
    }
    const preferredSkillsScore = rawPreferred.length > 0
        ? Math.round((matchedPreferred.length / rawPreferred.length) * 10 * 10) / 10
        : 10; // Full 10 marks if no preferred skills defined
    // 3. Experience Fit (Weight: 20)
    const expCandidate = candidate.totalExperienceYears;
    const minExp = job.minExperienceYears !== null && job.minExperienceYears !== undefined ? Number(job.minExperienceYears) : null;
    const maxExp = job.maxExperienceYears !== null && job.maxExperienceYears !== undefined ? Number(job.maxExperienceYears) : null;
    let experienceScore = 20;
    let expFit = 'perfect';
    if (expCandidate === null || expCandidate === undefined || isNaN(Number(expCandidate))) {
        expFit = 'unknown';
        experienceScore = 10; // Neutral half score for unknown experience
    }
    else if (minExp !== null || maxExp !== null) {
        const cExp = Number(expCandidate);
        const low = minExp !== null ? minExp : 0;
        const high = maxExp !== null ? maxExp : 99;
        if (cExp >= low && cExp <= high) {
            expFit = 'perfect';
            experienceScore = 20;
        }
        else if (cExp < low) {
            expFit = 'under';
            const deficit = low - cExp;
            const decayRatio = deficit / Math.max(low, 1);
            experienceScore = Math.max(0, Math.round(20 * (1 - decayRatio) * 10) / 10);
        }
        else {
            expFit = 'over';
            const surplus = cExp - high;
            // Over-qualification has mild decay down to min 10
            experienceScore = Math.max(10, Math.round((20 - surplus * 1.5) * 10) / 10);
        }
    }
    // 4. Role & Keyword TF-IDF Cosine Similarity (Weight: 10)
    const jobText = `${job.title} ${job.department || ''} ${job.description || ''}`;
    const candidateText = candidate.resumeText
        ? candidate.resumeText.slice(0, 20480)
        : `${candidate.role || ''} ${candidate.currentDesignation || ''} ${Array.from(candidateSkills).join(' ')}`;
    const rawCosine = computeCosineSimilarity(jobText, candidateText);
    // Scale cosine: a keyword cosine >= 0.5 between JD and resume denotes strong relevance -> full 10 marks
    const normalizedCosine = Math.min(1.0, rawCosine / 0.5);
    const similarityScore = Math.round(normalizedCosine * 10 * 10) / 10;
    // 5. Education Match (Weight: 5)
    let educationMatch = true;
    let educationScore = 5;
    if (job.educationRequired && job.educationRequired.trim()) {
        const reqEdu = job.educationRequired.toLowerCase().trim();
        const candidateEduArray = Array.isArray(candidate.education)
            ? candidate.education
            : [];
        let matched = false;
        for (const edu of candidateEduArray) {
            const deg = (edu.degree || '').toLowerCase();
            if (deg && (deg.includes(reqEdu) || reqEdu.includes(deg))) {
                matched = true;
                break;
            }
        }
        if (!matched && candidate.resumeText) {
            // Check resume text for required education keyword
            matched = new RegExp(`\\b${reqEdu.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(candidate.resumeText);
        }
        if (matched) {
            educationMatch = true;
            educationScore = 5;
        }
        else if (candidateEduArray.length === 0 && !candidate.resumeText) {
            educationMatch = false;
            educationScore = 2.5; // Unknown education
        }
        else {
            educationMatch = false;
            educationScore = 0;
        }
    }
    // 6. Location Match (Weight: 5)
    let locationMatch = true;
    let locationScore = 5;
    if (job.location && job.location.trim()) {
        const jLoc = job.location.toLowerCase();
        const isRemoteOrHybrid = jLoc.includes('remote') || jLoc.includes('hybrid') || jLoc.includes('any');
        if (isRemoteOrHybrid) {
            locationMatch = true;
            locationScore = 5;
        }
        else if (candidate.currentLocation && candidate.currentLocation.trim()) {
            const cLoc = candidate.currentLocation.toLowerCase().trim();
            const cities = ['bangalore', 'mumbai', 'pune', 'delhi', 'faridabad', 'chennai', 'hyderabad', 'kolkata', 'gurgaon', 'noida', 'ahmedabad'];
            let jobCity = '';
            for (const city of cities) {
                if (jLoc.includes(city)) {
                    jobCity = city;
                    break;
                }
            }
            if (jobCity && cLoc.includes(jobCity)) {
                locationMatch = true;
                locationScore = 5;
            }
            else if (cLoc.includes(jLoc) || jLoc.includes(cLoc)) {
                locationMatch = true;
                locationScore = 5;
            }
            else {
                locationMatch = false;
                locationScore = 0;
            }
        }
        else {
            locationMatch = false;
            locationScore = 2.5; // Unknown location
        }
    }
    // Total Score clamped to 0 - 100
    const rawTotal = requiredSkillsScore +
        preferredSkillsScore +
        experienceScore +
        similarityScore +
        educationScore +
        locationScore;
    const overallScore = Math.min(100, Math.max(0, Math.round(rawTotal)));
    return {
        candidateId: candidate.id,
        overallScore,
        breakdown: {
            requiredSkillsScore,
            matchedRequired,
            missingRequired,
            preferredSkillsScore,
            matchedPreferred,
            missingPreferred,
            experienceScore,
            experience: {
                candidate: expCandidate ?? null,
                min: minExp,
                max: maxExp,
                fit: expFit,
            },
            similarityScore,
            educationScore,
            educationMatch,
            locationScore,
            locationMatch,
        },
        derivedFromJd: derivedFromJd ? true : undefined,
    };
}
export class JobMatchingService {
    /**
     * Evaluates and ranks all candidates for a given job opening.
     * Efficiently executes in memory with lean DB projection.
     */
    static async getJobMatches(params) {
        const { jobId, companyId, minScore = 0, limit = 50, page = 1, includeApplied = true, location, minExp, maxExp, } = params;
        // 1. Fetch Job Opening
        const job = await prisma.jobOpening.findFirst({
            where: { id: jobId, companyId },
        });
        if (!job) {
            throw new Error('Job opening not found');
        }
        // 2. Fetch candidates with lean column projection, skipping archived
        const candidateWhere = {
            companyId,
            isArchived: false,
        };
        if (location && location.trim()) {
            candidateWhere.currentLocation = { contains: location.trim() };
        }
        if (minExp !== undefined && !isNaN(minExp)) {
            candidateWhere.totalExperienceYears = {
                ...(candidateWhere.totalExperienceYears || {}),
                gte: Number(minExp),
            };
        }
        if (maxExp !== undefined && !isNaN(maxExp)) {
            candidateWhere.totalExperienceYears = {
                ...(candidateWhere.totalExperienceYears || {}),
                lte: Number(maxExp),
            };
        }
        const candidates = await prisma.candidate.findMany({
            where: candidateWhere,
            select: {
                id: true,
                name: true,
                role: true,
                email: true,
                phone: true,
                currentDesignation: true,
                currentLocation: true,
                totalExperienceYears: true,
                skills: true,
                education: true,
                resumeText: true,
                avatar: true,
                matchScore: true,
                status: true,
                applications: {
                    where: { jobOpeningId: jobId },
                    select: {
                        id: true,
                        stage: true,
                        callStatus: true,
                        matchScore: true,
                    },
                    take: 1,
                },
            },
        });
        const jobInput = {
            id: job.id,
            title: job.title,
            department: job.department,
            location: job.location,
            description: job.description,
            requiredSkills: job.requiredSkills,
            preferredSkills: job.preferredSkills,
            minExperienceYears: job.minExperienceYears,
            maxExperienceYears: job.maxExperienceYears,
            educationRequired: job.educationRequired,
        };
        // 3. Score all candidates in memory
        const scoredResults = [];
        for (const c of candidates) {
            const activeApp = c.applications?.[0];
            const isApplied = !!activeApp;
            if (!includeApplied && isApplied) {
                continue;
            }
            const match = evaluateCandidateMatch(jobInput, {
                id: c.id,
                name: c.name,
                role: c.role,
                currentDesignation: c.currentDesignation,
                currentLocation: c.currentLocation,
                totalExperienceYears: c.totalExperienceYears,
                skills: c.skills,
                education: c.education,
                // Truncate resumeText to 20 KB to prevent excessive memory overhead
                resumeText: c.resumeText ? c.resumeText.slice(0, 20480) : null,
            });
            if (match.overallScore >= minScore) {
                scoredResults.push({
                    candidateId: c.id,
                    candidate: {
                        id: c.id,
                        name: c.name,
                        role: c.role,
                        email: c.email,
                        phone: c.phone,
                        currentDesignation: c.currentDesignation,
                        currentLocation: c.currentLocation,
                        totalExperienceYears: c.totalExperienceYears,
                        skills: Array.isArray(c.skills) ? c.skills : [],
                        avatar: c.avatar,
                        status: c.status,
                    },
                    overallScore: match.overallScore,
                    stage: activeApp?.stage,
                    applicationId: activeApp?.id,
                    callStatus: activeApp?.callStatus,
                    canScheduleInterview: activeApp?.stage === 'shortlisted' && activeApp?.callStatus === 'called',
                    breakdown: match.breakdown,
                    derivedFromJd: match.derivedFromJd,
                });
            }
        }
        // 4. Sort by overallScore descending, then candidate name
        scoredResults.sort((a, b) => b.overallScore - a.overallScore || a.candidate.name.localeCompare(b.candidate.name));
        // 5. Pagination
        const total = scoredResults.length;
        const startIndex = (page - 1) * limit;
        const paginated = scoredResults.slice(startIndex, startIndex + limit);
        return {
            job: {
                id: job.id,
                title: job.title,
                department: job.department,
                location: job.location,
                requiredSkills: job.requiredSkills,
                preferredSkills: job.preferredSkills,
                minExperienceYears: job.minExperienceYears,
                maxExperienceYears: job.maxExperienceYears,
                educationRequired: job.educationRequired,
            },
            matches: paginated,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit) || 1,
        };
    }
}
