import { z } from 'zod';
export const getEmployeesQuerySchema = z.object({
    department: z.string().optional(),
    status: z.string().optional(),
    search: z.string().optional(),
});
export const createEmployeeSchema = z.object({
    name: z.string().min(2, 'Full name is required'),
    email: z.string().email('Valid email is required'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    roleName: z.enum(['super_admin', 'hr_manager', 'department_manager', 'employee']),
    department: z.string().min(1, 'Department is required'),
    designation: z.string().min(1, 'Designation is required'),
    branch: z.string().optional(),
    reportingManager: z.string().optional(),
    phone: z.string().optional(),
    shift: z.string().optional(),
});
export const resetPasswordSchema = z.object({
    newPassword: z.string().min(6, 'Password must be at least 6 characters').optional(),
});
