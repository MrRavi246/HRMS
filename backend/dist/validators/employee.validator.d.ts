import { z } from 'zod';
export declare const getEmployeesQuerySchema: z.ZodObject<{
    department: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodString>;
    search: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status?: string | undefined;
    search?: string | undefined;
    department?: string | undefined;
}, {
    status?: string | undefined;
    search?: string | undefined;
    department?: string | undefined;
}>;
export declare const createEmployeeSchema: z.ZodObject<{
    name: z.ZodString;
    email: z.ZodString;
    password: z.ZodString;
    roleName: z.ZodEnum<["super_admin", "hr_manager", "department_manager", "employee"]>;
    department: z.ZodString;
    designation: z.ZodString;
    branch: z.ZodOptional<z.ZodString>;
    reportingManager: z.ZodOptional<z.ZodString>;
    phone: z.ZodOptional<z.ZodString>;
    shift: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    email: string;
    designation: string;
    department: string;
    password: string;
    roleName: "employee" | "super_admin" | "hr_manager" | "department_manager";
    shift?: string | undefined;
    branch?: string | undefined;
    phone?: string | undefined;
    reportingManager?: string | undefined;
}, {
    name: string;
    email: string;
    designation: string;
    department: string;
    password: string;
    roleName: "employee" | "super_admin" | "hr_manager" | "department_manager";
    shift?: string | undefined;
    branch?: string | undefined;
    phone?: string | undefined;
    reportingManager?: string | undefined;
}>;
export declare const resetPasswordSchema: z.ZodObject<{
    newPassword: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    newPassword?: string | undefined;
}, {
    newPassword?: string | undefined;
}>;
