import { z } from 'zod';
export declare const idCardResponseSchema: z.ZodObject<{
    employeeId: z.ZodString;
    fullName: z.ZodString;
    salutation: z.ZodNullable<z.ZodEnum<["Mr.", "Ms."]>>;
    employeeCode: z.ZodString;
    designation: z.ZodString;
    mobile: z.ZodString;
    photoUrl: z.ZodString;
    bloodGroup: z.ZodString;
    dateOfBirth: z.ZodString;
    dateOfJoining: z.ZodString;
    emergencyContact: z.ZodObject<{
        name: z.ZodString;
        relation: z.ZodString;
        phone: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        name: string;
        phone: string;
        relation: string;
    }, {
        name: string;
        phone: string;
        relation: string;
    }>;
    residentAddress: z.ZodString;
    company: z.ZodObject<{
        name: z.ZodString;
        address: z.ZodString;
        contactNo: z.ZodString;
        email: z.ZodString;
        website: z.ZodString;
        logoUrl: z.ZodNullable<z.ZodString>;
        isoLine: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        email: string;
        name: string;
        address: string;
        contactNo: string;
        website: string;
        logoUrl: string | null;
        isoLine: string;
    }, {
        email: string;
        name: string;
        address: string;
        contactNo: string;
        website: string;
        logoUrl: string | null;
        isoLine: string;
    }>;
    missingFields: z.ZodArray<z.ZodString, "many">;
    notes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    generatedAt: z.ZodString;
}, "strip", z.ZodTypeAny, {
    company: {
        email: string;
        name: string;
        address: string;
        contactNo: string;
        website: string;
        logoUrl: string | null;
        isoLine: string;
    };
    employeeCode: string;
    designation: string;
    employeeId: string;
    fullName: string;
    dateOfBirth: string;
    bloodGroup: string;
    salutation: "Mr." | "Ms." | null;
    mobile: string;
    photoUrl: string;
    dateOfJoining: string;
    emergencyContact: {
        name: string;
        phone: string;
        relation: string;
    };
    residentAddress: string;
    missingFields: string[];
    generatedAt: string;
    notes?: string[] | undefined;
}, {
    company: {
        email: string;
        name: string;
        address: string;
        contactNo: string;
        website: string;
        logoUrl: string | null;
        isoLine: string;
    };
    employeeCode: string;
    designation: string;
    employeeId: string;
    fullName: string;
    dateOfBirth: string;
    bloodGroup: string;
    salutation: "Mr." | "Ms." | null;
    mobile: string;
    photoUrl: string;
    dateOfJoining: string;
    emergencyContact: {
        name: string;
        phone: string;
        relation: string;
    };
    residentAddress: string;
    missingFields: string[];
    generatedAt: string;
    notes?: string[] | undefined;
}>;
export type IdCardResponse = z.infer<typeof idCardResponseSchema>;
