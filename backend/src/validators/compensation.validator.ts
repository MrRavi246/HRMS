import { z } from 'zod';

export const updateCompensationSchema = z.object({
  ctc: z.number().min(0).optional(),
  monthlyCtc: z.number().min(0).optional(),
  grossSalary: z.number().min(0, 'Gross salary must be positive').optional(),
  basicSalary: z.number().min(0, 'Basic salary must be positive').optional(),
  hra: z.number().min(0).optional(),
  conveyance: z.number().min(0).optional(),
  specialAllowance: z.number().min(0).optional(),
  pfApplicable: z.boolean().optional(),
  pfType: z.enum(['percentage', 'amount']).optional(),
  pfValue: z.number().min(0).optional(),
  employerPfApplicable: z.boolean().optional(),
  employerPfType: z.enum(['percentage', 'amount']).optional(),
  employerPfValue: z.number().min(0).optional(),
  esicApplicable: z.boolean().optional(),
  esicType: z.enum(['percentage', 'amount']).optional(),
  esicValue: z.number().min(0).optional(),
  employerEsicApplicable: z.boolean().optional(),
  employerEsicType: z.enum(['percentage', 'amount']).optional(),
  employerEsicValue: z.number().min(0).optional(),
  advanceBonusApplicable: z.boolean().optional(),
  advanceBonusAmount: z.number().min(0).optional(),
  ptApplicable: z.boolean().optional(),
  ptAmount: z.number().min(0).optional(),
  gratuityApplicable: z.boolean().optional(),
  gratuityType: z.enum(['percentage', 'amount']).optional(),
  gratuityValue: z.number().min(0).optional(),
  diwaliBonusApplicable: z.boolean().optional(),
  diwaliBonusType: z.enum(['percentage', 'amount']).optional(),
  diwaliBonusValue: z.number().min(0).optional(),
  tdsMonthly: z.number().min(0).optional(),
  otherDeductions: z.number().min(0).optional(),
  otherDeductionsRemarks: z.string().optional().nullable(),
  loanMonthlyEmi: z.number().min(0).optional(),
  bankName: z.string().optional().nullable(),
  accountNumber: z.string().optional().nullable(),
  ifscCode: z.string().optional().nullable(),
  effectiveMonth: z.string().optional(),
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
