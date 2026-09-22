import { z } from 'zod';
export const punchAttendanceSchema = z.object({
    type: z.enum(['in', 'out']),
    location: z.string().optional(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
});
export const regularizeAttendanceSchema = z.object({
    date: z.string().min(1, 'Date is required'),
    punchIn: z.string().min(1, 'Punch in time is required'),
    punchOut: z.string().min(1, 'Punch out time is required'),
    reason: z.string().min(5, 'Reason must be at least 5 characters'),
});
