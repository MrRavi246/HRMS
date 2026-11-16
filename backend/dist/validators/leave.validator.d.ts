import { z } from 'zod';
export declare const validateLeaveSchema: z.ZodObject<{
    type: z.ZodString;
    startDate: z.ZodString;
    endDate: z.ZodString;
    session: z.ZodOptional<z.ZodEnum<["full", "first_half", "second_half"]>>;
    reason: z.ZodOptional<z.ZodString>;
    employeeId: z.ZodOptional<z.ZodString>;
    substituteEmployeeId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: string;
    startDate: string;
    endDate: string;
    reason?: string | undefined;
    employeeId?: string | undefined;
    session?: "full" | "first_half" | "second_half" | undefined;
    substituteEmployeeId?: string | undefined;
}, {
    type: string;
    startDate: string;
    endDate: string;
    reason?: string | undefined;
    employeeId?: string | undefined;
    session?: "full" | "first_half" | "second_half" | undefined;
    substituteEmployeeId?: string | undefined;
}>;
export declare const applyLeaveSchema: z.ZodObject<{
    type: z.ZodString;
    startDate: z.ZodString;
    endDate: z.ZodString;
    days: z.ZodOptional<z.ZodNumber>;
    session: z.ZodOptional<z.ZodEnum<["full", "first_half", "second_half"]>>;
    reason: z.ZodString;
    employeeId: z.ZodOptional<z.ZodString>;
    substituteEmployeeId: z.ZodNullable<z.ZodOptional<z.ZodString>>;
    handoverNotes: z.ZodNullable<z.ZodOptional<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    type: string;
    reason: string;
    startDate: string;
    endDate: string;
    days?: number | undefined;
    employeeId?: string | undefined;
    session?: "full" | "first_half" | "second_half" | undefined;
    substituteEmployeeId?: string | null | undefined;
    handoverNotes?: string | null | undefined;
}, {
    type: string;
    reason: string;
    startDate: string;
    endDate: string;
    days?: number | undefined;
    employeeId?: string | undefined;
    session?: "full" | "first_half" | "second_half" | undefined;
    substituteEmployeeId?: string | null | undefined;
    handoverNotes?: string | null | undefined;
}>;
export declare const updateLeaveStatusSchema: z.ZodObject<{
    status: z.ZodOptional<z.ZodEnum<["pending_substitute", "substitute_declined", "pending_manager", "pending_hr", "approved", "rejected", "pending", "cancelled"]>>;
    action: z.ZodOptional<z.ZodEnum<["substitute_approve", "substitute_decline", "manager_approve", "hr_approve", "reject", "approved", "cancel", "bypass_substitute", "reassign_substitute"]>>;
    rejectionReason: z.ZodOptional<z.ZodString>;
    remarks: z.ZodOptional<z.ZodString>;
    substituteEmployeeId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status?: "approved" | "rejected" | "substitute_declined" | "pending_manager" | "pending_hr" | "cancelled" | "pending" | "pending_substitute" | undefined;
    action?: "reject" | "cancel" | "approved" | "substitute_approve" | "substitute_decline" | "manager_approve" | "hr_approve" | "reassign_substitute" | "bypass_substitute" | undefined;
    rejectionReason?: string | undefined;
    remarks?: string | undefined;
    substituteEmployeeId?: string | undefined;
}, {
    status?: "approved" | "rejected" | "substitute_declined" | "pending_manager" | "pending_hr" | "cancelled" | "pending" | "pending_substitute" | undefined;
    action?: "reject" | "cancel" | "approved" | "substitute_approve" | "substitute_decline" | "manager_approve" | "hr_approve" | "reassign_substitute" | "bypass_substitute" | undefined;
    rejectionReason?: string | undefined;
    remarks?: string | undefined;
    substituteEmployeeId?: string | undefined;
}>;
export declare const reassignSubstituteSchema: z.ZodObject<{
    substituteEmployeeId: z.ZodString;
    handoverNotes: z.ZodOptional<z.ZodString>;
    remarks: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    substituteEmployeeId: string;
    remarks?: string | undefined;
    handoverNotes?: string | undefined;
}, {
    substituteEmployeeId: string;
    remarks?: string | undefined;
    handoverNotes?: string | undefined;
}>;
