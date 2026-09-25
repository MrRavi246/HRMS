import { z } from 'zod';
export declare const claimExpenseSchema: z.ZodObject<{
    title: z.ZodString;
    category: z.ZodEnum<["Travel", "Food", "Hotel", "Fuel", "Internet", "Office"]>;
    amount: z.ZodNumber;
    date: z.ZodString;
    receiptUrl: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    date: string;
    amount: number;
    category: "Office" | "Travel" | "Food" | "Hotel" | "Fuel" | "Internet";
    title: string;
    receiptUrl?: string | undefined;
}, {
    date: string;
    amount: number;
    category: "Office" | "Travel" | "Food" | "Hotel" | "Fuel" | "Internet";
    title: string;
    receiptUrl?: string | undefined;
}>;
export declare const createTaskSchema: z.ZodObject<{
    title: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    priority: z.ZodEnum<["urgent", "high", "medium", "low"]>;
    dueDate: z.ZodOptional<z.ZodString>;
    assignedToId: z.ZodString;
    taskType: z.ZodOptional<z.ZodEnum<["task", "review_request", "approval_request", "delegation"]>>;
    reviewerId: z.ZodOptional<z.ZodString>;
    subtasks: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    title: string;
    priority: "urgent" | "high" | "medium" | "low";
    assignedToId: string;
    description?: string | undefined;
    dueDate?: string | undefined;
    taskType?: "task" | "review_request" | "approval_request" | "delegation" | undefined;
    reviewerId?: string | undefined;
    subtasks?: string[] | undefined;
}, {
    title: string;
    priority: "urgent" | "high" | "medium" | "low";
    assignedToId: string;
    description?: string | undefined;
    dueDate?: string | undefined;
    taskType?: "task" | "review_request" | "approval_request" | "delegation" | undefined;
    reviewerId?: string | undefined;
    subtasks?: string[] | undefined;
}>;
