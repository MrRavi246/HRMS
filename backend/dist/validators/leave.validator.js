import { z } from 'zod';
export const validateLeaveSchema = z.object({
    type: z.string().min(1, 'Leave type is required'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    session: z.enum(['full', 'first_half', 'second_half', 'start_half', 'end_half', 'both_half']).optional(),
    startSession: z.enum(['full', 'first_half', 'second_half']).optional(),
    endSession: z.enum(['full', 'first_half', 'second_half']).optional(),
    reason: z.string().optional(),
    employeeId: z.string().optional(),
    substituteEmployeeId: z.string().optional(),
});
export const applyLeaveSchema = z.object({
    type: z.string().min(1, 'Leave type is required'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    days: z.number().min(0.5).optional(),
    session: z.enum(['full', 'first_half', 'second_half', 'start_half', 'end_half', 'both_half']).optional(),
    startSession: z.enum(['full', 'first_half', 'second_half']).optional(),
    endSession: z.enum(['full', 'first_half', 'second_half']).optional(),
    reason: z.string().min(3, 'Reason must be at least 3 characters'),
    employeeId: z.string().optional(),
    substituteEmployeeId: z.string().optional().nullable(),
    handoverNotes: z.string().optional().nullable(),
});
export const updateLeaveStatusSchema = z.object({
    status: z
        .enum([
        'pending_substitute',
        'substitute_declined',
        'pending_manager',
        'pending_hr',
        'approved',
        'rejected',
        'pending',
        'cancelled',
    ])
        .optional(),
    action: z
        .enum([
        'substitute_approve',
        'substitute_decline',
        'manager_approve',
        'hr_approve',
        'reject',
        'approved',
        'cancel',
        'bypass_substitute',
        'reassign_substitute',
    ])
        .optional(),
    rejectionReason: z.string().optional(),
    remarks: z.string().optional(),
    substituteEmployeeId: z.string().optional(),
});
export const reassignSubstituteSchema = z.object({
    substituteEmployeeId: z.string().min(1, 'Substitute employee ID is required'),
    handoverNotes: z.string().optional(),
    remarks: z.string().optional(),
});
