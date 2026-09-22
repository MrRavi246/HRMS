import { z } from 'zod';
export const claimExpenseSchema = z.object({
    title: z.string().min(3, 'Title is required'),
    category: z.enum(['Travel', 'Food', 'Hotel', 'Fuel', 'Internet', 'Office']),
    amount: z.number().positive('Amount must be greater than zero'),
    date: z.string().min(1, 'Date is required'),
    receiptUrl: z.string().optional(),
});
export const createTaskSchema = z.object({
    title: z.string().min(3, 'Title is required'),
    description: z.string().optional(),
    priority: z.enum(['urgent', 'high', 'medium', 'low']),
    dueDate: z.string().optional(),
    assignedToId: z.string().min(1, 'Assignee is required'),
    taskType: z.enum(['task', 'review_request', 'approval_request', 'delegation']).optional(),
    reviewerId: z.string().optional(),
    subtasks: z.array(z.string()).optional(),
});
