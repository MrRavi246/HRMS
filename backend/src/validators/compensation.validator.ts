import { z } from 'zod';

export const updateCompensationSchema = z.object({
  ctc: z.number().min(0).optional(),
  monthlyCtc: z.number().min(0).optional(),
  grossSalary: z.number().min(0, 'Gross salary must be positive'),
  basicSalary: z.number().min(0, 'Basic salary must be positive'),
  hra: z.number().min(0).default(0),
  conveyance: z.number().min(0).default(0),
  specialAllowance: z.number().min(0).default(0),
  pfApplicable: z.boolean().default(true),
  pfType: z.enum(['percentage', 'amount']).default('percentage'),
  pfValue: z.number().min(0).default(12),
  employerPfApplicable: z.boolean().default(true),
  employerPfType: z.enum(['percentage', 'amount']).default('percentage'),
  employerPfValue: z.number().min(0).default(12),
  esicApplicable: z.boolean().default(false),
  ptApplicable: z.boolean().default(true),
  ptAmount: z.number().min(0).default(200),
  gratuityApplicable: z.boolean().default(false),
  gratuityType: z.enum(['percentage', 'amount']).default('percentage'),
  gratuityValue: z.number().min(0).default(4.81),
  diwaliBonusApplicable: z.boolean().default(true),
  diwaliBonusType: z.enum(['percentage', 'amount']).default('percentage'),
  diwaliBonusValue: z.number().min(0).default(8.33),
  tdsMonthly: z.number().min(0).default(0),
  loanMonthlyEmi: z.number().min(0).optional(),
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
