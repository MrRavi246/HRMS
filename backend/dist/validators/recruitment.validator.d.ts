import { z } from 'zod';
export declare const jobOpeningSchema: z.ZodEffects<z.ZodObject<{
    title: z.ZodString;
    department: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    location: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    experience: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    vacancies: z.ZodDefault<z.ZodNumber>;
    salaryRange: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    status: z.ZodDefault<z.ZodOptional<z.ZodEnum<["active", "draft", "closed"]>>>;
    requiredSkills: z.ZodNullable<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
    preferredSkills: z.ZodNullable<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
    minExperienceYears: z.ZodNullable<z.ZodOptional<z.ZodNumber>>;
    maxExperienceYears: z.ZodNullable<z.ZodOptional<z.ZodNumber>>;
    educationRequired: z.ZodNullable<z.ZodOptional<z.ZodString>>;
    description: z.ZodNullable<z.ZodOptional<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    status: "active" | "closed" | "draft";
    department: string;
    location: string;
    title: string;
    experience: string;
    vacancies: number;
    salaryRange: string;
    description?: string | null | undefined;
    requiredSkills?: string[] | null | undefined;
    preferredSkills?: string[] | null | undefined;
    minExperienceYears?: number | null | undefined;
    maxExperienceYears?: number | null | undefined;
    educationRequired?: string | null | undefined;
}, {
    title: string;
    status?: "active" | "closed" | "draft" | undefined;
    description?: string | null | undefined;
    department?: string | undefined;
    location?: string | undefined;
    experience?: string | undefined;
    vacancies?: number | undefined;
    salaryRange?: string | undefined;
    requiredSkills?: string[] | null | undefined;
    preferredSkills?: string[] | null | undefined;
    minExperienceYears?: number | null | undefined;
    maxExperienceYears?: number | null | undefined;
    educationRequired?: string | null | undefined;
}>, {
    status: "active" | "closed" | "draft";
    department: string;
    location: string;
    title: string;
    experience: string;
    vacancies: number;
    salaryRange: string;
    description?: string | null | undefined;
    requiredSkills?: string[] | null | undefined;
    preferredSkills?: string[] | null | undefined;
    minExperienceYears?: number | null | undefined;
    maxExperienceYears?: number | null | undefined;
    educationRequired?: string | null | undefined;
}, {
    title: string;
    status?: "active" | "closed" | "draft" | undefined;
    description?: string | null | undefined;
    department?: string | undefined;
    location?: string | undefined;
    experience?: string | undefined;
    vacancies?: number | undefined;
    salaryRange?: string | undefined;
    requiredSkills?: string[] | null | undefined;
    preferredSkills?: string[] | null | undefined;
    minExperienceYears?: number | null | undefined;
    maxExperienceYears?: number | null | undefined;
    educationRequired?: string | null | undefined;
}>;
export declare const shortlistCandidatesSchema: z.ZodObject<{
    candidateIds: z.ZodArray<z.ZodString, "many">;
}, "strip", z.ZodTypeAny, {
    candidateIds: string[];
}, {
    candidateIds: string[];
}>;
export declare const updateCallStatusSchema: z.ZodObject<{
    callStatus: z.ZodEnum<["pending", "called", "not_reachable", "callback_requested"]>;
    calledAt: z.ZodNullable<z.ZodOptional<z.ZodString>>;
    notes: z.ZodNullable<z.ZodOptional<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    callStatus: "pending" | "called" | "not_reachable" | "callback_requested";
    notes?: string | null | undefined;
    calledAt?: string | null | undefined;
}, {
    callStatus: "pending" | "called" | "not_reachable" | "callback_requested";
    notes?: string | null | undefined;
    calledAt?: string | null | undefined;
}>;
export declare const updateStageSchema: z.ZodEffects<z.ZodObject<{
    stage: z.ZodEnum<["new", "shortlisted", "interview_scheduled", "interviewed", "selected", "rejected", "offer_sent", "offer_accepted", "offer_declined", "hired", "withdrawn"]>;
    rejectionReason: z.ZodNullable<z.ZodOptional<z.ZodString>>;
    notes: z.ZodNullable<z.ZodOptional<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    stage: "rejected" | "shortlisted" | "new" | "interview_scheduled" | "offer_sent" | "hired" | "withdrawn" | "interviewed" | "selected" | "offer_accepted" | "offer_declined";
    rejectionReason?: string | null | undefined;
    notes?: string | null | undefined;
}, {
    stage: "rejected" | "shortlisted" | "new" | "interview_scheduled" | "offer_sent" | "hired" | "withdrawn" | "interviewed" | "selected" | "offer_accepted" | "offer_declined";
    rejectionReason?: string | null | undefined;
    notes?: string | null | undefined;
}>, {
    stage: "rejected" | "shortlisted" | "new" | "interview_scheduled" | "offer_sent" | "hired" | "withdrawn" | "interviewed" | "selected" | "offer_accepted" | "offer_declined";
    rejectionReason?: string | null | undefined;
    notes?: string | null | undefined;
}, {
    stage: "rejected" | "shortlisted" | "new" | "interview_scheduled" | "offer_sent" | "hired" | "withdrawn" | "interviewed" | "selected" | "offer_accepted" | "offer_declined";
    rejectionReason?: string | null | undefined;
    notes?: string | null | undefined;
}>;
