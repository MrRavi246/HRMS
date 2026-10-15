import { z } from 'zod';
export const applyLeaveSchema = z.object({
    type: z.string().min(1, 'Leave type is required'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    days: z.number().min(0.5, 'Minimum 0.5 day').max(3, 'Employees can take a maximum of 3 leaves per application, regardless of total quota'),
    session: z.enum(['full', 'first_half', 'second_half']).optional(),
    reason: z.string().min(5, 'Reason must be at least 5 characters'),
});
export const updateLeaveStatusSchema = z.object({
    status: z.enum(['pending_manager', 'pending_hr', 'approved', 'rejected', 'pending', 'cancelled']),
    action: z.enum(['manager_approve', 'hr_approve', 'reject', 'approved', 'cancel']).optional(),
    rejectionReason: z.string().optional(),
});
