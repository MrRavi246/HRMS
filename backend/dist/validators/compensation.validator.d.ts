import { z } from 'zod';
export declare const updateCompensationSchema: z.ZodObject<{
    grossSalary: z.ZodNumber;
    basicSalary: z.ZodNumber;
    hra: z.ZodDefault<z.ZodNumber>;
    conveyance: z.ZodDefault<z.ZodNumber>;
    specialAllowance: z.ZodDefault<z.ZodNumber>;
    pfApplicable: z.ZodDefault<z.ZodBoolean>;
    pfType: z.ZodDefault<z.ZodEnum<["percentage", "amount"]>>;
    pfValue: z.ZodDefault<z.ZodNumber>;
    esicApplicable: z.ZodDefault<z.ZodBoolean>;
    ptApplicable: z.ZodDefault<z.ZodBoolean>;
    diwaliBonusApplicable: z.ZodDefault<z.ZodBoolean>;
    diwaliBonusType: z.ZodDefault<z.ZodEnum<["percentage", "amount"]>>;
    diwaliBonusValue: z.ZodDefault<z.ZodNumber>;
    tdsMonthly: z.ZodDefault<z.ZodNumber>;
    bankName: z.ZodOptional<z.ZodString>;
    accountNumber: z.ZodOptional<z.ZodString>;
    ifscCode: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    grossSalary: number;
    basicSalary: number;
    hra: number;
    conveyance: number;
    specialAllowance: number;
    pfApplicable: boolean;
    pfType: "percentage" | "amount";
    pfValue: number;
    esicApplicable: boolean;
    ptApplicable: boolean;
    tdsMonthly: number;
    diwaliBonusApplicable: boolean;
    diwaliBonusType: "percentage" | "amount";
    diwaliBonusValue: number;
    bankName?: string | undefined;
    accountNumber?: string | undefined;
    ifscCode?: string | undefined;
}, {
    grossSalary: number;
    basicSalary: number;
    hra?: number | undefined;
    conveyance?: number | undefined;
    specialAllowance?: number | undefined;
    pfApplicable?: boolean | undefined;
    pfType?: "percentage" | "amount" | undefined;
    pfValue?: number | undefined;
    esicApplicable?: boolean | undefined;
    ptApplicable?: boolean | undefined;
    tdsMonthly?: number | undefined;
    diwaliBonusApplicable?: boolean | undefined;
    diwaliBonusType?: "percentage" | "amount" | undefined;
    diwaliBonusValue?: number | undefined;
    bankName?: string | undefined;
    accountNumber?: string | undefined;
    ifscCode?: string | undefined;
}>;
export declare const updateWorkingSiteSchema: z.ZodObject<{
    workingSite: z.ZodString;
    workingSiteId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    workingSite: string;
    workingSiteId?: string | undefined;
}, {
    workingSite: string;
    workingSiteId?: string | undefined;
}>;
export declare const createWorkingSiteSchema: z.ZodObject<{
    name: z.ZodString;
    code: z.ZodOptional<z.ZodString>;
    type: z.ZodDefault<z.ZodEnum<["plant", "office", "warehouse", "other"]>>;
    address: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "office" | "plant" | "warehouse" | "other";
    name: string;
    code?: string | undefined;
    address?: string | undefined;
}, {
    name: string;
    code?: string | undefined;
    type?: "office" | "plant" | "warehouse" | "other" | undefined;
    address?: string | undefined;
}>;
