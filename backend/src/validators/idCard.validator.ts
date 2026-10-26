import { z } from 'zod';

export const idCardResponseSchema = z.object({
  employeeId: z.string(),
  fullName: z.string(),
  salutation: z.enum(['Mr.', 'Ms.']).nullable(),
  employeeCode: z.string(),
  designation: z.string(),
  mobile: z.string(),
  photoUrl: z.string(),
  bloodGroup: z.string(),
  dateOfBirth: z.string(),
  dateOfJoining: z.string(),
  emergencyContact: z.object({
    name: z.string(),
    relation: z.string(),
    phone: z.string(),
  }),
  residentAddress: z.string(),
  company: z.object({
    name: z.string(),
    address: z.string(),
    contactNo: z.string(),
    email: z.string(),
    website: z.string(),
    logoUrl: z.string().nullable(),
    isoLine: z.string(),
  }),
  missingFields: z.array(z.string()),
  notes: z.array(z.string()).optional(),
  generatedAt: z.string(),
});

export type IdCardResponse = z.infer<typeof idCardResponseSchema>;
