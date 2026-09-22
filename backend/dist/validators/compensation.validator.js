import { z } from 'zod';
export const updateCompensationSchema = z.object({
    grossSalary: z.number().min(0, 'Gross salary must be positive'),
    basicSalary: z.number().min(0, 'Basic salary must be positive'),
    hra: z.number().min(0).default(0),
    conveyance: z.number().min(0).default(0),
    specialAllowance: z.number().min(0).default(0),
    pfApplicable: z.boolean().default(true),
    pfType: z.enum(['percentage', 'amount']).default('percentage'),
    pfValue: z.number().min(0).default(12),
    esicApplicable: z.boolean().default(false),
    ptApplicable: z.boolean().default(true),
    diwaliBonusApplicable: z.boolean().default(true),
    diwaliBonusType: z.enum(['percentage', 'amount']).default('percentage'),
    diwaliBonusValue: z.number().min(0).default(8.33),
    tdsMonthly: z.number().min(0).default(0),
    bankName: z.string().optional(),
    accountNumber: z.string().optional(),
    ifscCode: z.string().optional(),
});
export const updateWorkingSiteSchema = z.object({
    workingSite: z.string().min(1, 'Working site is required'),
    workingSiteId: z.string().optional(),
});
export const createWorkingSiteSchema = z.object({
    name: z.string().min(1, 'Working site name is required'),
    code: z.string().optional(),
    type: z.enum(['plant', 'office', 'warehouse', 'other']).default('plant'),
    address: z.string().optional(),
});
