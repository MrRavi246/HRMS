import { z } from 'zod';
export const createUserSchema = z.object({
    name: z.string().min(2, 'Name is required'),
    email: z.string().email('Valid work email is required'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    role_name: z.string().min(1, 'Role name is required'),
    phone: z.string().optional(),
    department: z.string().optional(),
    designation: z.string().optional(),
    branch: z.string().optional(),
    reporting_manager: z.string().optional(),
    allowMobilePunch: z.boolean().optional(),
});
