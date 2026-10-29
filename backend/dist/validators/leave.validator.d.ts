import { z } from 'zod';
export declare const validateLeaveSchema: z.ZodObject<{
    type: z.ZodString;
    startDate: z.ZodString;
    endDate: z.ZodString;
    session: z.ZodOptional<z.ZodEnum<["full", "first_half", "second_half"]>>;
    reason: z.ZodOptional<z.ZodString>;
    employeeId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: string;
    startDate: string;
    endDate: string;
    reason?: string | undefined;
    employeeId?: string | undefined;
    session?: "full" | "first_half" | "second_half" | undefined;
}, {
    type: string;
    startDate: string;
    endDate: string;
    reason?: string | undefined;
    employeeId?: string | undefined;
    session?: "full" | "first_half" | "second_half" | undefined;
}>;
export declare const applyLeaveSchema: z.ZodObject<{
    type: z.ZodString;
    startDate: z.ZodString;
    endDate: z.ZodString;
    days: z.ZodOptional<z.ZodNumber>;
    session: z.ZodOptional<z.ZodEnum<["full", "first_half", "second_half"]>>;
    reason: z.ZodString;
    employeeId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: string;
    reason: string;
    startDate: string;
    endDate: string;
    days?: number | undefined;
    employeeId?: string | undefined;
    session?: "full" | "first_half" | "second_half" | undefined;
}, {
    type: string;
    reason: string;
    startDate: string;
    endDate: string;
    days?: number | undefined;
    employeeId?: string | undefined;
    session?: "full" | "first_half" | "second_half" | undefined;
}>;
export declare const updateLeaveStatusSchema: z.ZodObject<{
    status: z.ZodEnum<["pending_manager", "pending_hr", "approved", "rejected", "pending", "cancelled"]>;
    action: z.ZodOptional<z.ZodEnum<["manager_approve", "hr_approve", "reject", "approved", "cancel"]>>;
    rejectionReason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status: "rejected" | "pending_hr" | "approved" | "cancelled" | "pending" | "pending_manager";
    action?: "reject" | "cancel" | "approved" | "manager_approve" | "hr_approve" | undefined;
    rejectionReason?: string | undefined;
}, {
    status: "rejected" | "pending_hr" | "approved" | "cancelled" | "pending" | "pending_manager";
    action?: "reject" | "cancel" | "approved" | "manager_approve" | "hr_approve" | undefined;
    rejectionReason?: string | undefined;
}>;
