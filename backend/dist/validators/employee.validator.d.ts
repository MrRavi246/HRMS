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
    password: string;
    department: string;
    email: string;
    name: string;
    designation: string;
    roleName: "employee" | "super_admin" | "department_manager" | "hr_manager";
    shift?: string | undefined;
    branch?: string | undefined;
    phone?: string | undefined;
    reportingManager?: string | undefined;
}, {
    password: string;
    department: string;
    email: string;
    name: string;
    designation: string;
    roleName: "employee" | "super_admin" | "department_manager" | "hr_manager";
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
export declare const updateMarriageDateSchema: z.ZodEffects<z.ZodObject<{
    maritalStatus: z.ZodNullable<z.ZodOptional<z.ZodString>>;
    marriageDate: z.ZodNullable<z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodDate]>>>;
    dateOfBirth: z.ZodNullable<z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodDate]>>>;
}, "strip", z.ZodTypeAny, {
    dateOfBirth?: string | Date | null | undefined;
    maritalStatus?: string | null | undefined;
    marriageDate?: string | Date | null | undefined;
}, {
    dateOfBirth?: string | Date | null | undefined;
    maritalStatus?: string | null | undefined;
    marriageDate?: string | Date | null | undefined;
}>, {
    dateOfBirth?: string | Date | null | undefined;
    maritalStatus?: string | null | undefined;
    marriageDate?: string | Date | null | undefined;
}, {
    dateOfBirth?: string | Date | null | undefined;
    maritalStatus?: string | null | undefined;
    marriageDate?: string | Date | null | undefined;
}>;
