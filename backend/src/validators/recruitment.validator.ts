import { z } from 'zod';

export const jobOpeningSchema = z
  .object({
    title: z.string().min(2, 'Job title must be at least 2 characters'),
    department: z.string().optional().default('PRODUCTION'),
    location: z.string().optional().default('Head Office'),
    experience: z.string().optional().default('2-5 Years'),
    vacancies: z.coerce.number().int().min(1, 'At least 1 vacancy required').default(1),
    salaryRange: z.string().optional().default('₹4,00,000 - ₹7,00,000 P.A.'),
    status: z.enum(['active', 'draft', 'closed']).optional().default('active'),
    requiredSkills: z.array(z.string()).optional().nullable(),
    preferredSkills: z.array(z.string()).optional().nullable(),
    minExperienceYears: z.coerce.number().min(0, 'Min experience cannot be negative').optional().nullable(),
    maxExperienceYears: z.coerce.number().min(0, 'Max experience cannot be negative').optional().nullable(),
    educationRequired: z.string().optional().nullable(),
    description: z.string().optional().nullable(),
  })
  .refine(
    (data) => {
      if (
        data.minExperienceYears !== undefined &&
        data.minExperienceYears !== null &&
        data.maxExperienceYears !== undefined &&
        data.maxExperienceYears !== null
      ) {
        return data.minExperienceYears <= data.maxExperienceYears;
      }
      return true;
    },
    {
      message: 'Minimum experience years cannot be greater than maximum experience years',
      path: ['minExperienceYears'],
    }
  );

export const shortlistCandidatesSchema = z.object({
  candidateIds: z.array(z.string().min(1)).min(1, 'At least one candidate ID is required'),
});

export const updateCallStatusSchema = z.object({
  callStatus: z.enum(['pending', 'called', 'not_reachable', 'callback_requested']),
  calledAt: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const updateStageSchema = z
  .object({
    stage: z.enum([
      'new',
      'shortlisted',
      'interview_scheduled',
      'interviewed',
      'selected',
      'rejected',
      'offer_sent',
      'offer_accepted',
      'offer_declined',
      'hired',
      'withdrawn',
    ]),
    rejectionReason: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.stage === 'rejected') {
        return !!data.rejectionReason && data.rejectionReason.trim().length > 0;
      }
      return true;
    },
    {
      message: 'A rejection reason is required when moving a candidate to rejected stage',
      path: ['rejectionReason'],
    }
  );
