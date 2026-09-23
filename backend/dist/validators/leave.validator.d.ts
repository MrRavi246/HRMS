import { z } from 'zod';
export declare const applyLeaveSchema: z.ZodObject<{
    type: z.ZodString;
    startDate: z.ZodString;
    endDate: z.ZodString;
    days: z.ZodNumber;
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    type: string;
    days: number;
    reason: string;
    startDate: string;
    endDate: string;
}, {
    type: string;
    days: number;
    reason: string;
    startDate: string;
    endDate: string;
}>;
export declare const updateLeaveStatusSchema: z.ZodObject<{
    status: z.ZodEnum<["pending_manager", "pending_hr", "approved", "rejected", "pending"]>;
    action: z.ZodOptional<z.ZodEnum<["manager_approve", "hr_approve", "reject", "approved"]>>;
    rejectionReason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status: "pending" | "rejected" | "approved" | "pending_manager" | "pending_hr";
    rejectionReason?: string | undefined;
    action?: "approved" | "manager_approve" | "hr_approve" | "reject" | undefined;
}, {
    status: "pending" | "rejected" | "approved" | "pending_manager" | "pending_hr";
    rejectionReason?: string | undefined;
    action?: "approved" | "manager_approve" | "hr_approve" | "reject" | undefined;
}>;
