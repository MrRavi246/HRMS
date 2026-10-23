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
export const updateMarriageDateSchema = z.object({
    maritalStatus: z.string().optional().nullable(),
    marriageDate: z.union([z.string(), z.date()]).optional().nullable(),
    dateOfBirth: z.union([z.string(), z.date()]).optional().nullable(),
}).superRefine((data, ctx) => {
    if (data.marriageDate) {
        if (data.maritalStatus !== 'Married') {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: 'Marriage date is only editable when marital status is Married',
                path: ['marriageDate'],
            });
        }
        const mDate = new Date(data.marriageDate);
        if (isNaN(mDate.getTime())) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: 'Invalid marriage date format',
                path: ['marriageDate'],
            });
        }
        else {
            if (mDate.getTime() > Date.now()) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: 'Marriage date cannot be in the future',
                    path: ['marriageDate'],
                });
            }
            if (data.dateOfBirth) {
                const bDate = new Date(data.dateOfBirth);
                if (!isNaN(bDate.getTime()) && mDate.getTime() <= bDate.getTime()) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: 'Marriage date must be after the date of birth',
                        path: ['marriageDate'],
                    });
                }
            }
        }
    }
});
