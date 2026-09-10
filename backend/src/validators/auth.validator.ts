import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid work email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  remember_me: z.boolean().optional(),
  device_name: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
