import { z } from 'zod';

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name is required (min 2 characters)'),
  email: z.string().trim().email('Valid work email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').optional().default('Admin@123456'),
  role_name: z.string().min(1, 'Role name is required').optional().default('employee'),
  phone: z.string().nullable().optional(),
  department: z.string().nullable().optional(),
  designation: z.string().nullable().optional(),
  branch: z.string().nullable().optional(),
  reporting_manager: z.string().nullable().optional(),
  reportingManager: z.string().nullable().optional(),
  reportingManagerName: z.string().nullable().optional(),
  reportingManagerId: z.string().nullable().optional(),
  reporting_manager_id: z.string().nullable().optional(),
  allowMobilePunch: z.boolean().optional(),
  monthlyCtc: z.coerce.number().nonnegative().optional(),
  grossSalary: z.coerce.number().nonnegative().optional(),
  effectiveFromMonth: z.string().optional(),
  payTypeOverride: z.enum(['monthly', 'daily_wage']).optional(),
  payTypeChangeReason: z.string().optional(),
});
