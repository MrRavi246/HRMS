import { z } from 'zod';
export declare const createUserSchema: z.ZodObject<{
    name: z.ZodString;
    email: z.ZodString;
    password: z.ZodString;
    role_name: z.ZodString;
    phone: z.ZodOptional<z.ZodString>;
    department: z.ZodOptional<z.ZodString>;
    designation: z.ZodOptional<z.ZodString>;
    branch: z.ZodOptional<z.ZodString>;
    reporting_manager: z.ZodOptional<z.ZodString>;
    allowMobilePunch: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    password: string;
    email: string;
    name: string;
    role_name: string;
    department?: string | undefined;
    branch?: string | undefined;
    phone?: string | undefined;
    designation?: string | undefined;
    allowMobilePunch?: boolean | undefined;
    reporting_manager?: string | undefined;
}, {
    password: string;
    email: string;
    name: string;
    role_name: string;
    department?: string | undefined;
    branch?: string | undefined;
    phone?: string | undefined;
    designation?: string | undefined;
    allowMobilePunch?: boolean | undefined;
    reporting_manager?: string | undefined;
}>;
