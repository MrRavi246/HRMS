import { CtcStructureResult } from './ctcCalculator.service.js';
export interface ResolvedMonthStructure extends CtcStructureResult {
    source: 'monthly_override' | 'revision' | 'bulk_upload' | 'base';
    periodKey: string;
    employeeId: string;
    companyId: string;
    reason?: string | null;
    structureId?: string;
}
export declare class SalaryStructureMonthService {
    /**
     * Computes monthly CTC structure from a base SalaryStructure while respecting all applicability flags,
     * explicit component splits, TDS, and other deductions.
     */
    private static calculateStructureFromBase;
    /**
     * Builds a ResolvedMonthStructure from a stored SalaryStructureMonth row enriched with non-persisted
     * component metadata (conveyance, specialAllowance, tdsMonthly, otherDeductions) from base SalaryStructure.
     */
    private static buildResolvedFromMonthRow;
    /**
     * Parse various representations of month/year into a normalized periodKey ('YYYY-MM')
     */
    static normalizePeriod(monthInput: string | number, yearInput?: number): {
        periodKey: string;
        monthName: string;
        year: number;
        monthIdx: number;
    };
    private static isBaseNewerThanRecord;
    private static resolveFromRevision;
    /**
     * Resolves the monthly CTC structure for a single employee in a given periodKey.
     * Priority:
     * 1. Specific SalaryStructureMonth record for (employeeId, periodKey), unless base SalaryStructure was updated more recently.
     * 2. Active SalaryRevision effective for that month (effectiveFrom <= periodEnd), unless base SalaryStructure was updated more recently.
     * 3. Base SalaryStructure record.
     */
    static getStructureForMonth(companyId: string, employeeId: string, periodKey: string): Promise<ResolvedMonthStructure>;
    /**
     * Batch resolves structures for multiple employees in one month.
     * Efficiently batch-queries overrides, revisions, and base structures.
     */
    static getBatchStructuresForMonth(companyId: string, employeeIds: string[], periodKey: string): Promise<Map<string, ResolvedMonthStructure>>;
    /**
     * Apply a manual CTC edit for an employee:
     * - scope = 'this_month' (DEFAULT): updates or creates `SalaryStructureMonth(source='monthly_override')`.
     * - scope = 'from_this_month': creates a `SalaryRevision` effective from the start of the month,
     *   updates base `SalaryStructure`, writes `CtcChangeHistory`, and records `SalaryStructureMonth(source='revision')`.
     *
     * Enforces payslip lock checks:
     * - If payslip is 'paid': BLOCKS with clear error message.
     * - If payslip is 'processed': allows update and signals if regeneration is required.
     */
    static setMonthlyOverride(companyId: string, employeeId: string, periodKey: string, data: {
        monthlyCtc: number;
        basicDa?: number;
        bonusAnnual?: number;
        reason: string;
        scope?: 'this_month' | 'from_this_month';
        createdById?: string;
    }): Promise<{
        structure: ResolvedMonthStructure;
        payslipStatus?: string;
        requiresRegeneration?: boolean;
        message: string;
    }>;
    /**
     * Recalculates CTC structure for all active employees under the new client calculation spec.
     * Default: dry run returning preview diff table.
     * If apply = true: writes SalaryRevision and SalaryStructureMonth in an atomic transaction.
     */
    static recalculateAllStructures(companyId: string, options: {
        effectiveMonth: string;
        apply?: boolean;
        createdById?: string;
    }): Promise<{
        periodKey: string;
        monthName: string;
        year: number;
        applied: boolean;
        summary: {
            totalActiveEmployees: number;
            evaluatedCount: number;
            grossChangedCount: number;
            netChangedCount: number;
            unchangedCount: number;
            missingCtcCount: number;
        };
        rows: any[];
    }>;
}
