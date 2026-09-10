import { z } from 'zod';

export const applyLeaveSchema = z.object({
  type: z.string().min(1, 'Leave type is required'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  days: z.number().min(0.5, 'Minimum 0.5 day'),
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
});

export const updateLeaveStatusSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  rejectionReason: z.string().optional(),
});
