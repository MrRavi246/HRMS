import { z } from 'zod';
export declare const loginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
    remember_me: z.ZodOptional<z.ZodBoolean>;
    device_name: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
    remember_me?: boolean | undefined;
    device_name?: string | undefined;
}, {
    email: string;
    password: string;
    remember_me?: boolean | undefined;
    device_name?: string | undefined;
}>;
export type LoginInput = z.infer<typeof loginSchema>;
