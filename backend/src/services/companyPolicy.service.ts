import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import {
  CompanyWorkerPolicy,
  DEFAULT_WORKER_POLICY,
  WorkerLatePenaltyPolicy,
} from '../utils/workerPolicy.js';

export const WORKER_POLICY_KEYS = [
  'WORKER_JOB_ROLES',
  'WORKER_PRESENT_ON_HOLIDAY',
  'WORKER_WEEKLY_OFF_PAID',
  'WORKER_PAY_WEEKLY_OFF_WORK',
  'WORKER_PAID_LEAVE',
  'WORKER_LATE_PENALTY',
  'WORKER_LATE_POLICY_CONFIRMED',
  'WORKER_DEFAULT_APPLY_PF',
  'WORKER_DEFAULT_APPLY_ESIC',
  'WORKER_DEFAULT_APPLY_PT',
] as const;

export function isSchemaNotPatchedError(err: any): boolean {
  const code = err?.code;
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 'P2021' ||
    code === 'P2022' ||
    msg.includes('does not exist') ||
    msg.includes('unknown column')
  );
}

function sanitizePolicy(rawMap: Map<string, any>): CompanyWorkerPolicy {
  const rolesRaw = rawMap.get('WORKER_JOB_ROLES');
  const WORKER_JOB_ROLES = Array.isArray(rolesRaw)
    ? rolesRaw.map((r) => String(r).trim()).filter(Boolean)
    : [...DEFAULT_WORKER_POLICY.WORKER_JOB_ROLES];

  const holidayRaw = rawMap.get('WORKER_PRESENT_ON_HOLIDAY');
  const WORKER_PRESENT_ON_HOLIDAY =
    holidayRaw === 'unpaid_holiday' || holidayRaw === 'pay_wage'
      ? holidayRaw
      : DEFAULT_WORKER_POLICY.WORKER_PRESENT_ON_HOLIDAY;

  const lateRaw = rawMap.get('WORKER_LATE_PENALTY');
  let WORKER_LATE_PENALTY: WorkerLatePenaltyPolicy = { ...DEFAULT_WORKER_POLICY.WORKER_LATE_PENALTY };
  if (lateRaw && typeof lateRaw === 'object') {
    const mode = ['every_n_lates', 'per_late', 'none'].includes(lateRaw.mode)
      ? lateRaw.mode
      : DEFAULT_WORKER_POLICY.WORKER_LATE_PENALTY.mode;
    const n = Number(lateRaw.n) > 0 ? Math.round(Number(lateRaw.n)) : 3;
    const penaltyDays =
      Number(lateRaw.penaltyDays) >= 0 && Number(lateRaw.penaltyDays) <= 1
        ? Number(lateRaw.penaltyDays)
        : 0.5;
    WORKER_LATE_PENALTY = { mode, n, penaltyDays };
  }

  return {
    WORKER_JOB_ROLES: WORKER_JOB_ROLES.length > 0 ? WORKER_JOB_ROLES : ['Worker'],
    WORKER_PRESENT_ON_HOLIDAY,
    WORKER_WEEKLY_OFF_PAID:
      rawMap.has('WORKER_WEEKLY_OFF_PAID')
        ? Boolean(rawMap.get('WORKER_WEEKLY_OFF_PAID'))
        : DEFAULT_WORKER_POLICY.WORKER_WEEKLY_OFF_PAID,
    WORKER_PAY_WEEKLY_OFF_WORK:
      rawMap.has('WORKER_PAY_WEEKLY_OFF_WORK')
        ? Boolean(rawMap.get('WORKER_PAY_WEEKLY_OFF_WORK'))
        : DEFAULT_WORKER_POLICY.WORKER_PAY_WEEKLY_OFF_WORK,
    WORKER_PAID_LEAVE:
      rawMap.has('WORKER_PAID_LEAVE')
        ? Boolean(rawMap.get('WORKER_PAID_LEAVE'))
        : DEFAULT_WORKER_POLICY.WORKER_PAID_LEAVE,
    WORKER_LATE_PENALTY,
    WORKER_LATE_POLICY_CONFIRMED:
      rawMap.has('WORKER_LATE_POLICY_CONFIRMED')
        ? Boolean(rawMap.get('WORKER_LATE_POLICY_CONFIRMED'))
        : DEFAULT_WORKER_POLICY.WORKER_LATE_POLICY_CONFIRMED,
    WORKER_DEFAULT_APPLY_PF:
      rawMap.has('WORKER_DEFAULT_APPLY_PF')
        ? Boolean(rawMap.get('WORKER_DEFAULT_APPLY_PF'))
        : DEFAULT_WORKER_POLICY.WORKER_DEFAULT_APPLY_PF,
    WORKER_DEFAULT_APPLY_ESIC:
      rawMap.has('WORKER_DEFAULT_APPLY_ESIC')
        ? Boolean(rawMap.get('WORKER_DEFAULT_APPLY_ESIC'))
        : DEFAULT_WORKER_POLICY.WORKER_DEFAULT_APPLY_ESIC,
    WORKER_DEFAULT_APPLY_PT:
      rawMap.has('WORKER_DEFAULT_APPLY_PT')
        ? Boolean(rawMap.get('WORKER_DEFAULT_APPLY_PT'))
        : DEFAULT_WORKER_POLICY.WORKER_DEFAULT_APPLY_PT,
  };
}

export class CompanyPolicyService {
  static async getWorkerPolicy(companyId: string): Promise<CompanyWorkerPolicy> {
    try {
      const rows = await prisma.companySetting.findMany({
        where: {
          companyId,
          key: { in: [...WORKER_POLICY_KEYS] },
        },
      });
      const map = new Map<string, any>();
      for (const r of rows) {
        map.set(r.key, r.value);
      }
      return sanitizePolicy(map);
    } catch (err) {
      if (isSchemaNotPatchedError(err)) {
        return { ...DEFAULT_WORKER_POLICY };
      }
      throw err;
    }
  }

  static async updateWorkerPolicy(
    companyId: string,
    partial: Partial<CompanyWorkerPolicy>,
    actor?: { id: string; email?: string }
  ): Promise<CompanyWorkerPolicy> {
    const previous = await this.getWorkerPolicy(companyId);
    const mergedMap = new Map<string, any>(Object.entries(previous));
    for (const key of WORKER_POLICY_KEYS) {
      if (partial[key] !== undefined) {
        mergedMap.set(key, partial[key]);
      }
    }
    const nextPolicy = sanitizePolicy(mergedMap);

    const changedKeys: string[] = [];
    for (const key of WORKER_POLICY_KEYS) {
      if (partial[key] !== undefined) {
        changedKeys.push(key);
        await prisma.companySetting.upsert({
          where: { companyId_key: { companyId, key } },
          create: {
            companyId,
            key,
            value: (nextPolicy as any)[key],
            updatedById: actor?.id || null,
          },
          update: {
            value: (nextPolicy as any)[key],
            updatedById: actor?.id || null,
          },
        });
      }
    }

    if (changedKeys.length > 0) {
      await AuditService.record({
        companyId,
        actor: actor ? { id: actor.id, email: actor.email || '' } : undefined,
        event: 'worker_policy.updated',
        category: 'payroll',
        action: 'settings_update',
        summary: `Updated daily-wage worker policy settings (${changedKeys.join(', ')})`,
        previousState: previous,
        newState: nextPolicy,
        result: 'success',
        source: 'ui',
      }).catch(() => {});
    }

    return nextPolicy;
  }

  static async getSettingValue<T = any>(companyId: string, key: string): Promise<T | null> {
    try {
      const row = await prisma.companySetting.findUnique({
        where: { companyId_key: { companyId, key } },
      });
      return row ? (row.value as T) : null;
    } catch (err) {
      if (isSchemaNotPatchedError(err)) return null;
      throw err;
    }
  }

  static async setSettingValue(
    companyId: string,
    key: string,
    value: any,
    actorId?: string
  ): Promise<void> {
    await prisma.companySetting.upsert({
      where: { companyId_key: { companyId, key } },
      create: {
        companyId,
        key,
        value,
        updatedById: actorId || null,
      },
      update: {
        value,
        updatedById: actorId || null,
      },
    });
  }
}
