import { z } from 'zod';
export declare const punchAttendanceSchema: z.ZodObject<{
    type: z.ZodEnum<["in", "out"]>;
    location: z.ZodOptional<z.ZodString>;
    latitude: z.ZodOptional<z.ZodNumber>;
    longitude: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    type: "in" | "out";
    location?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
}, {
    type: "in" | "out";
    location?: string | undefined;
    latitude?: number | undefined;
    longitude?: number | undefined;
}>;
export declare const regularizeAttendanceSchema: z.ZodObject<{
    date: z.ZodString;
    punchIn: z.ZodString;
    punchOut: z.ZodString;
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    date: string;
    punchIn: string;
    punchOut: string;
    reason: string;
}, {
    date: string;
    punchIn: string;
    punchOut: string;
    reason: string;
}>;
