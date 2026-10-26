import { IdCardResponse } from '../validators/idCard.validator.js';
export declare const DEFAULT_COMPANY_CARD_CONFIG: {
    name: string;
    address: string;
    contactNo: string;
    email: string;
    website: string;
    logoUrl: string;
    isoLine: string;
};
/**
 * Format date strictly using UTC components to prevent any timezone shift (e.g. 1st of month shifting to previous day)
 */
export declare function formatUtcDate(date: Date | string | null | undefined): string;
/**
 * Format mobile number: if exactly 10 digits without leading +, prefix with +91. Otherwise keep as stored.
 */
export declare function formatMobile(phone: string | null | undefined): string;
/**
 * Derive salutation from gender: Male -> 'Mr.', Female -> 'Ms.', else null
 */
export declare function deriveSalutation(gender: string | null | undefined): 'Mr.' | 'Ms.' | null;
export interface CallerContext {
    userId: string;
    role: string;
    employeeId?: string;
    ipAddress?: string;
    userAgent?: string;
}
export declare class IdCardService {
    /**
     * Generates official card data for an employee (single source of truth for Web & Mobile)
     */
    static getIdCardData(companyId: string, targetIdentifier: string, caller: CallerContext, apiBase: string): Promise<IdCardResponse>;
}
