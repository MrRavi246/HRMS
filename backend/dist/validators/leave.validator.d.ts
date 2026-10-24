import { z } from 'zod';
export declare const applyLeaveSchema: z.ZodObject<{
    type: z.ZodString;
    startDate: z.ZodString;
    endDate: z.ZodString;
    days: z.ZodNumber;
    session: z.ZodOptional<z.ZodEnum<["full", "first_half", "second_half"]>>;
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    type: string;
    days: number;
    reason: string;
    startDate: string;
    endDate: string;
    session?: "full" | "first_half" | "second_half" | undefined;
}, {
    type: string;
    days: number;
    reason: string;
    startDate: string;
    endDate: string;
    session?: "full" | "first_half" | "second_half" | undefined;
}>;
export declare const updateLeaveStatusSchema: z.ZodObject<{
    status: z.ZodEnum<["pending_manager", "pending_hr", "approved", "rejected", "pending", "cancelled"]>;
    action: z.ZodOptional<z.ZodEnum<["manager_approve", "hr_approve", "reject", "approved", "cancel"]>>;
    rejectionReason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status: "rejected" | "pending" | "approved" | "pending_manager" | "pending_hr" | "cancelled";
    rejectionReason?: string | undefined;
    action?: "approved" | "manager_approve" | "hr_approve" | "cancel" | "reject" | undefined;
}, {
    status: "rejected" | "pending" | "approved" | "pending_manager" | "pending_hr" | "cancelled";
    rejectionReason?: string | undefined;
    action?: "approved" | "manager_approve" | "hr_approve" | "cancel" | "reject" | undefined;
}>;
