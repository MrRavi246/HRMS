export const DEFAULT_PROBATION_MONTHS = 3;

/**
 * Adds `months` calendar months to a joining date in UTC, clamping to end-of-month if needed.
 */
export function computeProbationEndDate(
  joiningDate: Date | string,
  months: number = DEFAULT_PROBATION_MONTHS
): Date {
  const start = joiningDate instanceof Date ? new Date(joiningDate.getTime()) : new Date(joiningDate);
  if (isNaN(start.getTime())) {
    const fallback = new Date();
    fallback.setUTCMonth(fallback.getUTCMonth() + months);
    return fallback;
  }
  const targetYear = start.getUTCFullYear();
  const targetMonth = start.getUTCMonth() + months;
  const origDay = start.getUTCDate();

  // Last day of target month
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(origDay, lastDayOfTargetMonth);

  return new Date(Date.UTC(targetYear, targetMonth, clampedDay, 0, 0, 0, 0));
}

export interface ProbationCheckContext {
  joiningDate?: Date | string | null;
  confirmationStatus?: string | null;
  probationEndDate?: Date | string | null;
  confirmedAt?: Date | string | null;
}

/**
 * Determines whether an employee is currently within their 3-month probation period.
 * - If `confirmedAt` is set and <= `now`, probation is complete (confirmed).
 * - If `joiningDate` + 3 months (or `probationEndDate`) > `now`, employee is automatically on probation.
 */
export function isEmployeeOnProbation(
  emp?: ProbationCheckContext | null,
  now: Date = new Date()
): boolean {
  if (!emp) return false;

  if (emp.confirmedAt) {
    const conf = emp.confirmedAt instanceof Date ? emp.confirmedAt : new Date(emp.confirmedAt);
    if (!isNaN(conf.getTime()) && conf <= now) {
      return false;
    }
  }

  if (emp.probationEndDate) {
    const end = emp.probationEndDate instanceof Date ? emp.probationEndDate : new Date(emp.probationEndDate);
    if (!isNaN(end.getTime())) {
      return now < end;
    }
  }

  if (emp.joiningDate) {
    const end = computeProbationEndDate(emp.joiningDate, DEFAULT_PROBATION_MONTHS);
    return now < end;
  }

  return emp.confirmationStatus === 'probation';
}

/**
 * Resolves initial confirmationStatus and probationEndDate for a given joining date.
 */
export function resolveProbationFieldsForJoiningDate(
  joiningDate: Date | string,
  now: Date = new Date()
): {
  confirmationStatus: 'probation' | 'confirmed';
  probationEndDate: Date;
} {
  const probationEndDate = computeProbationEndDate(joiningDate, DEFAULT_PROBATION_MONTHS);
  const onProbation = now < probationEndDate;
  return {
    confirmationStatus: onProbation ? 'probation' : 'confirmed',
    probationEndDate,
  };
}
