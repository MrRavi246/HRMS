import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import path from 'path';
import { matchSkillsFromText } from '../data/skills.js';
export class NoOpResumeEnricher {
    async enrich(candidateData) {
        return candidateData;
    }
}
const INDIAN_CITIES = [
    'Bengaluru', 'Bangalore', 'Mumbai', 'Delhi', 'New Delhi', 'Hyderabad',
    'Ahmedabad', 'Chennai', 'Kolkata', 'Surat', 'Pune', 'Jaipur',
    'Lucknow', 'Kanpur', 'Nagpur', 'Indore', 'Thane', 'Bhopal',
    'Visakhapatnam', 'Vadodara', 'Rajkot', 'Noida', 'Gurgaon', 'Gurugram',
    'Ghaziabad', 'Coimbatore', 'Chandigarh', 'Mysuru', 'Nashik', 'Faridabad',
    'Aurangabad', 'Jamshedpur', 'Ranchi', 'Dehradun', 'Madurai', 'Hubli',
];
export class ResumeParserService {
    static enricher = new NoOpResumeEnricher();
    static setEnricher(enricher) {
        this.enricher = enricher;
    }
    /**
     * Extracts raw text from Buffer based on file extension and MIME type.
     */
    static async extractRawText(buffer, originalName, mimeType) {
        const ext = path.extname(originalName).toLowerCase();
        try {
            if (ext === '.pdf' || mimeType === 'application/pdf') {
                const parser = new PDFParse({ data: buffer });
                const res = await parser.getText();
                await parser.destroy();
                return (res?.text || '').trim();
            }
            if (ext === '.docx' ||
                mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
                const { value } = await mammoth.extractRawText({ buffer });
                return (value || '').trim();
            }
            // Plain .doc or unsupported scanned formats without OCR
            return '';
        }
        catch (err) {
            console.warn(`[ResumeParserService] Extraction failed for ${originalName}:`, err?.message);
            return '';
        }
    }
    /**
     * Main entry point to parse a resume buffer.
     */
    static async parseResumeBuffer(buffer, originalName, mimeType) {
        const rawText = await this.extractRawText(buffer, originalName, mimeType);
        const parsed = this.parseResumeText(rawText, originalName);
        return await this.enricher.enrich(parsed);
    }
    /**
     * Pure deterministic extraction engine operating on text strings.
     */
    static parseResumeText(rawText, fallbackFileName) {
        // Cap text at 200 KB
        const cappedText = (rawText || '').slice(0, 200 * 1024).trim();
        if (!cappedText || cappedText.length < 20) {
            return {
                name: this.deriveNameFromFileName(fallbackFileName) || 'Unknown Candidate',
                email: '',
                phone: '',
                phoneNormalized: '',
                skills: [],
                totalExperienceYears: 0,
                education: [],
                resumeText: cappedText,
                parseStatus: 'failed',
                parseConfidence: 0,
                parseNotes: 'Scanned or unsupported file: enter details manually.',
                needsReview: true,
            };
        }
        const notes = [];
        let confidenceScore = 0;
        // 1. Email Extraction
        const emailMatch = cappedText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        const email = emailMatch ? emailMatch[0].toLowerCase().trim() : '';
        if (email) {
            confidenceScore += 0.25;
        }
        else {
            notes.push('Email address not found');
        }
        // 2. Phone Extraction (Indian format normalized to last 10 digits)
        const phone = this.extractIndianPhone(cappedText);
        const phoneNormalized = phone ? phone.replace(/\D/g, '').slice(-10) : '';
        if (phoneNormalized && phoneNormalized.length === 10) {
            confidenceScore += 0.2;
        }
        else {
            notes.push('Phone number not found');
        }
        // 3. Name Extraction
        let name = this.extractName(cappedText);
        let nameNeedsReview = false;
        if (!name && email) {
            name = this.deriveNameFromEmail(email);
            nameNeedsReview = true;
            notes.push('Name derived from email localpart; verify spelling');
        }
        if (!name) {
            name = this.deriveNameFromFileName(fallbackFileName) || 'Unknown Candidate';
            nameNeedsReview = true;
            notes.push('Name missing; derived from file name');
        }
        else if (!nameNeedsReview) {
            confidenceScore += 0.25;
        }
        // 4. Skills Extraction
        const skills = matchSkillsFromText(cappedText);
        if (skills.length >= 2) {
            confidenceScore += 0.15;
        }
        else if (skills.length === 1) {
            confidenceScore += 0.08;
            notes.push('Only 1 skill identified');
        }
        else {
            notes.push('No technical skills identified');
        }
        // 5. Total Experience Extraction
        const totalExperienceYears = this.extractExperienceYears(cappedText);
        if (totalExperienceYears > 0 || /\b(fresher|entry level)\b/i.test(cappedText)) {
            confidenceScore += 0.15;
        }
        // 6. Education Extraction
        const education = this.extractEducation(cappedText);
        // 7. Current Designation (Best Effort)
        const currentDesignation = this.extractCurrentDesignation(cappedText);
        // 8. Location Extraction (Best Effort)
        const currentLocation = this.extractLocation(cappedText);
        // 9. Compensation & Notice Period (Optional)
        const ctcInfo = this.extractCtcAndNotice(cappedText);
        // Determine parse confidence & needsReview flag
        confidenceScore = Math.min(1, Math.max(0, Math.round(confidenceScore * 100) / 100));
        let needsReview = false;
        if (confidenceScore < 0.6) {
            needsReview = true;
            notes.push('Low extraction confidence (< 60%)');
        }
        if (nameNeedsReview || !name || name === 'Unknown Candidate') {
            needsReview = true;
        }
        if (!email && !phoneNormalized) {
            needsReview = true;
            notes.push('Both contact email and phone are missing');
        }
        let parseStatus = 'parsed';
        if (confidenceScore >= 0.75 && !needsReview) {
            parseStatus = 'parsed';
        }
        else if (confidenceScore >= 0.4) {
            parseStatus = 'partial';
        }
        else {
            parseStatus = 'failed';
        }
        return {
            name,
            email,
            phone: phone || (phoneNormalized ? `+91 ${phoneNormalized}` : ''),
            phoneNormalized,
            skills,
            totalExperienceYears,
            currentDesignation,
            currentLocation,
            education,
            currentCtc: ctcInfo.currentCtc,
            expectedCtc: ctcInfo.expectedCtc,
            noticePeriodDays: ctcInfo.noticePeriodDays,
            resumeText: cappedText,
            parseStatus,
            parseConfidence: confidenceScore,
            parseNotes: notes.join('; '),
            needsReview,
        };
    }
    /**
     * Extracts Indian phone numbers, supporting +91, 0, or plain 10 digits starting with 6-9.
     */
    static extractIndianPhone(text) {
        const patterns = [
            /(?:\+91|91|0)?[-\s]?[6-9]\d{4}[-\s]?\d{5}\b/,
            /(?:\+91|91|0)?[-\s]?[6-9]\d{9}\b/,
            /\b[6-9]\d{2}[-\s]?\d{3}[-\s]?\d{4}\b/,
        ];
        for (const pat of patterns) {
            const match = text.match(pat);
            if (match) {
                const raw = match[0].trim();
                const digits = raw.replace(/\D/g, '');
                if (digits.length >= 10) {
                    const last10 = digits.slice(-10);
                    return `+91 ${last10.slice(0, 5)} ${last10.slice(5)}`;
                }
            }
        }
        return '';
    }
    /**
     * Name extraction heuristic examining prominent header lines.
     */
    static extractName(text) {
        // 1. Explicit label check
        const labelMatch = text.match(/(?:Name|Full Name|Candidate Name)\s*[:\-]\s*([A-Za-z\s.'-]{2,40})/i);
        if (labelMatch && labelMatch[1]) {
            const cleaned = labelMatch[1].trim();
            if (cleaned.length >= 2 && !/^(resume|curriculum|profile)$/i.test(cleaned)) {
                return this.cleanName(cleaned);
            }
        }
        // 2. Scan top 10 lines
        const lines = text
            .split('\n')
            .map((l) => l.trim())
            .filter((l) => l.length > 0)
            .slice(0, 10);
        const ignoredKeywords = [
            'curriculum', 'vitae', 'resume', 'bio-data', 'biodata', 'profile',
            'summary', 'objective', 'contact', 'address', 'phone', 'email',
            'experience', 'education', 'skills', 'declaration', 'page', 'http', 'www',
        ];
        for (const line of lines) {
            const lower = line.toLowerCase();
            if (ignoredKeywords.some((kw) => lower.includes(kw)))
                continue;
            if (line.includes('@'))
                continue;
            if (/\d/.test(line))
                continue; // Names don't have numbers
            // Candidate name is typically 2 to 4 capitalized words
            const words = line.split(/\s+/).filter((w) => w.length > 0);
            if (words.length >= 2 && words.length <= 4) {
                const isAllCapitalized = words.every((w) => /^[A-Z][a-zA-Z.'-]*$/.test(w));
                const isAllUppercase = words.every((w) => /^[A-Z.'-]+$/.test(w)) && line.length >= 4;
                if (isAllCapitalized || isAllUppercase) {
                    return this.cleanName(line);
                }
            }
        }
        return '';
    }
    static cleanName(name) {
        return name
            .replace(/[,;:]/g, '')
            .split(/\s+/)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(' ')
            .trim();
    }
    static deriveNameFromEmail(email) {
        const local = email.split('@')[0];
        const cleaned = local.replace(/[0-9._-]+/g, ' ').trim();
        if (cleaned.length >= 2) {
            return this.cleanName(cleaned);
        }
        return '';
    }
    static deriveNameFromFileName(fileName) {
        if (!fileName)
            return '';
        const base = path.basename(fileName, path.extname(fileName));
        const cleaned = base
            .replace(/[-_]+/g, ' ')
            .replace(/\b(resume|cv|biodata|profile|doc|pdf)\b/gi, '')
            .replace(/[0-9]+/g, '')
            .trim();
        if (cleaned.length >= 2) {
            return this.cleanName(cleaned);
        }
        return '';
    }
    /**
     * Extracts total experience in years.
     */
    static extractExperienceYears(text) {
        // Explicit pattern: "X years Y months" or "X+ years of experience"
        const explicitPatterns = [
            /(?:total\s+)?experience\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(?:\+)?\s*(?:years?|yrs?)(?:\s*(?:and\s*)?(\d+)\s*(?:months?|mos?))?/i,
            /(\d+(?:\.\d+)?)\s*(?:\+)?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:experience|exp)/i,
            /(?:working\s+since\s+)(\d{4})/i,
        ];
        const match1 = text.match(explicitPatterns[0]);
        if (match1) {
            const yrs = parseFloat(match1[1]) || 0;
            const mos = parseFloat(match1[2]) || 0;
            return Math.round((yrs + mos / 12) * 10) / 10;
        }
        const match2 = text.match(explicitPatterns[1]);
        if (match2) {
            return Math.round(parseFloat(match2[1]) * 10) / 10;
        }
        if (/\b(fresher|entry level)\b/i.test(text)) {
            return 0;
        }
        // Compute years from year ranges in Experience section
        const yearMatches = Array.from(text.matchAll(/\b(20\d\d|19\d\d)\s*(?:to|-|–)\s*(20\d\d|present|current|now)\b/gi));
        if (yearMatches.length > 0) {
            const currentYear = new Date().getFullYear();
            let earliest = currentYear;
            let latest = 0;
            for (const m of yearMatches) {
                const start = parseInt(m[1], 10);
                const end = /(present|current|now)/i.test(m[2]) ? currentYear : parseInt(m[2], 10);
                if (start >= 1970 && start <= currentYear && end >= start && end <= currentYear + 1) {
                    if (start < earliest)
                        earliest = start;
                    if (end > latest)
                        latest = end;
                }
            }
            if (latest > earliest) {
                return Math.min(40, latest - earliest);
            }
        }
        return 0;
    }
    /**
     * Extracts degrees and educational qualifications.
     */
    static extractEducation(text) {
        const list = [];
        const degreeKeywords = [
            { name: 'B.Tech', pat: /\b(B\.?\s*Tech|Bachelor of Technology)\b/i },
            { name: 'B.E', pat: /\b(B\.?\s*E\.?|Bachelor of Engineering)\b/i },
            { name: 'M.Tech', pat: /\b(M\.?\s*Tech|Master of Technology)\b/i },
            { name: 'Diploma', pat: /\b(Diploma in [A-Za-z\s]+|Polytechnic Diploma|Diploma)\b/i },
            { name: 'ITI', pat: /\b(ITI|Industrial Training Institute)\b/i },
            { name: 'B.Com', pat: /\b(B\.?\s*Com|Bachelor of Commerce)\b/i },
            { name: 'M.Com', pat: /\b(M\.?\s*Com|Master of Commerce)\b/i },
            { name: 'MBA', pat: /\b(MBA|Master of Business Administration)\b/i },
            { name: 'BBA', pat: /\b(BBA|Bachelor of Business Administration)\b/i },
            { name: 'BCA', pat: /\b(BCA|Bachelor of Computer Applications)\b/i },
            { name: 'MCA', pat: /\b(MCA|Master of Computer Applications)\b/i },
            { name: 'B.Sc', pat: /\b(B\.?\s*Sc|Bachelor of Science)\b/i },
            { name: 'M.Sc', pat: /\b(M\.?\s*Sc|Master of Science)\b/i },
            { name: '12th / HSC', pat: /\b(12th|HSC|Higher Secondary|Intermediate)\b/i },
            { name: '10th / SSC', pat: /\b(10th|SSC|Secondary School|Matriculation)\b/i },
        ];
        for (const deg of degreeKeywords) {
            if (deg.pat.test(text)) {
                // Try to find passing year near degree mention
                const contextRegex = new RegExp(`(?:${deg.pat.source})[\\s\\S]{0,100}?\\b(19\\d\\d|20\\d\\d)\\b`, 'i');
                const contextMatch = text.match(contextRegex);
                const year = contextMatch ? contextMatch[contextMatch.length - 1] : undefined;
                list.push({
                    degree: deg.name,
                    year,
                });
            }
        }
        return list;
    }
    /**
     * Extracts current or most recent designation.
     */
    static extractCurrentDesignation(text) {
        const match = text.match(/(?:Current\s+)?(?:Designation|Role|Job Title)\s*[:\-]\s*([^\n\r,;|]{2,50})/i);
        if (match && match[1]) {
            const candidate = match[1].trim();
            if (candidate.length >= 2 && !/^(company|date|salary|responsibilities)$/i.test(candidate)) {
                return candidate;
            }
        }
        return undefined;
    }
    /**
     * Extracts location from major Indian cities list.
     */
    static extractLocation(text) {
        for (const city of INDIAN_CITIES) {
            const regex = new RegExp(`\\b${city}\\b`, 'i');
            if (regex.test(text)) {
                return city;
            }
        }
        return undefined;
    }
    /**
     * Extracts CTC figures and Notice Period.
     */
    static extractCtcAndNotice(text) {
        let currentCtc;
        let expectedCtc;
        let noticePeriodDays;
        // Current CTC
        const ctcMatch = text.match(/Current\s+(?:CTC|Salary)\s*[:\-]?\s*(?:₹|Rs\.?|INR)?\s*(\d+(?:\.\d+)?)\s*(LPA|Lacs?|Lakhs?)?/i);
        if (ctcMatch && ctcMatch[1]) {
            let val = parseFloat(ctcMatch[1]);
            if (/LPA|Lacs?|Lakhs?/i.test(ctcMatch[2] || '')) {
                val = val * 100000;
            }
            currentCtc = val;
        }
        // Expected CTC
        const ectcMatch = text.match(/Expected\s+(?:CTC|Salary)\s*[:\-]?\s*(?:₹|Rs\.?|INR)?\s*(\d+(?:\.\d+)?)\s*(LPA|Lacs?|Lakhs?)?/i);
        if (ectcMatch && ectcMatch[1]) {
            let val = parseFloat(ectcMatch[1]);
            if (/LPA|Lacs?|Lakhs?/i.test(ectcMatch[2] || '')) {
                val = val * 100000;
            }
            expectedCtc = val;
        }
        // Notice Period
        const noticeMatch = text.match(/Notice\s+Period\s*[:\-]?\s*(\d+)\s*(days?|months?|weeks?)/i);
        if (noticeMatch) {
            const count = parseInt(noticeMatch[1], 10);
            const unit = (noticeMatch[2] || '').toLowerCase();
            if (unit.startsWith('month')) {
                noticePeriodDays = count * 30;
            }
            else if (unit.startsWith('week')) {
                noticePeriodDays = count * 7;
            }
            else {
                noticePeriodDays = count;
            }
        }
        else if (/Immediate\s+joiner/i.test(text)) {
            noticePeriodDays = 0;
        }
        return { currentCtc, expectedCtc, noticePeriodDays };
    }
}
