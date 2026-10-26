import { prisma } from '../src/config/prisma.js';
import { assertBalanceInvariant } from '../src/utils/balanceInvariant.js';

interface EmployeeBaselinePlan {
  employeeId: string;
  employeeCode: string;
  name: string;
  status: string;
  confirmationStatus: string;
  confirmedAt: Date | null;
  existingBalanceId: string | null;
  before: {
    allocated: number;
    used: number;
    pending: number;
    remaining: number;
  };
  after: {
    allocated: number;
    used: number;
    pending: number;
    remaining: number;
  };
  action: 'create' | 'update' | 'noop';
}

export interface CompanyBaselineResult {
  companyId: string;
  companyName: string;
  plans: EmployeeBaselinePlan[];
  summary: {
    totalEmployees: number;
    toCreate: number;
    toUpdate: number;
    noop: number;
    totalAllocatedBefore: number;
    totalAllocatedAfter: number;
    totalUsed: number;
    totalPending: number;
    totalRemainingBefore: number;
    totalRemainingAfter: number;
  };
}

export async function computeBaselinePlans(companyId?: string): Promise<{
  resultsByCompany: CompanyBaselineResult[];
}> {
  const companies = companyId
    ? await prisma.company.findMany({ where: { id: companyId } })
    : await prisma.company.findMany({ where: { status: 'active' } });

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1; // 1-12
  const resultsByCompany: CompanyBaselineResult[] = [];

  for (const comp of companies) {
    const targetCompanyId = comp.id;

    // Fetch all active/non-terminated employees for this company
    const employees = await prisma.employee.findMany({
      where: {
        companyId: targetCompanyId,
        status: { not: 'terminated' },
      },
      include: {
        user: { select: { name: true } },
        leaveBalances: {
          where: { year: currentYear },
        },
      },
      orderBy: { employeeCode: 'asc' },
    });

    const plans: EmployeeBaselinePlan[] = [];

    for (const emp of employees) {
      // Prefer existing 'LEAVE' balance, fallback to 'PL' or any existing current year row
      const existing =
        emp.leaveBalances.find((b) => b.type === 'LEAVE') ||
        emp.leaveBalances.find((b) => b.type === 'PL') ||
        emp.leaveBalances[0] ||
        null;

      const before = {
        allocated: existing?.allocated ?? 0,
        used: existing?.used ?? 0,
        pending: existing?.pending ?? 0,
        remaining: existing?.remaining ?? 0,
      };

      const isProbation = emp.confirmationStatus === 'probation';
      let earnedYTD = 0;

      if (!isProbation) {
        let startMonth = 1;
        if (emp.confirmedAt) {
          const confDate = new Date(emp.confirmedAt);
          if (confDate.getFullYear() === currentYear) {
            startMonth = confDate.getMonth() + 1;
          } else if (confDate.getFullYear() > currentYear) {
            startMonth = currentMonth + 1;
          }
        }
        const eligibleMonths = Math.max(0, currentMonth - startMonth + 1);
        earnedYTD = Math.round(eligibleMonths * 1.5 * 10) / 10;
      }

      // Preserved used & pending from real history
      const used = before.used;
      const pending = before.pending;

      // Allocated freezes earnedYTD or ensures allocated >= used + pending
      const allocated = isProbation
        ? used + pending
        : Math.max(earnedYTD, used + pending);

      const remaining = Math.round((allocated - used - pending) * 10) / 10;

      const after = {
        allocated,
        used,
        pending,
        remaining,
      };

      assertBalanceInvariant(after, `Employee ${emp.employeeCode} (${comp.name})`);

      let action: 'create' | 'update' | 'noop' = 'update';
      if (!existing) {
        action = 'create';
      } else if (
        Math.abs(before.allocated - after.allocated) < 0.001 &&
        Math.abs(before.remaining - after.remaining) < 0.001
      ) {
        action = 'noop';
      }

      plans.push({
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: emp.user?.name || 'Staff Member',
        status: emp.status,
        confirmationStatus: emp.confirmationStatus,
        confirmedAt: emp.confirmedAt,
        existingBalanceId: existing?.id || null,
        before,
        after,
        action,
      });
    }

    const summary = {
      totalEmployees: plans.length,
      toCreate: plans.filter((p) => p.action === 'create').length,
      toUpdate: plans.filter((p) => p.action === 'update').length,
      noop: plans.filter((p) => p.action === 'noop').length,
      totalAllocatedBefore: plans.reduce((s, p) => s + p.before.allocated, 0),
      totalAllocatedAfter: plans.reduce((s, p) => s + p.after.allocated, 0),
      totalUsed: plans.reduce((s, p) => s + p.after.used, 0),
      totalPending: plans.reduce((s, p) => s + p.after.pending, 0),
      totalRemainingBefore: plans.reduce((s, p) => s + p.before.remaining, 0),
      totalRemainingAfter: plans.reduce((s, p) => s + p.after.remaining, 0),
    };

    resultsByCompany.push({
      companyId: targetCompanyId,
      companyName: comp.name,
      plans,
      summary,
    });
  }

  return { resultsByCompany };
}

async function run() {
  const isApply = process.argv.includes('--apply');
  console.log(`=== CMK HRMS LEAVE BASELINE MIGRATION (${isApply ? 'APPLY MODE' : 'DRY RUN'}) ===\n`);

  const { resultsByCompany } = await computeBaselinePlans();

  let grandTotalEmployees = 0;
  let grandTotalCreated = 0;
  let grandTotalUpdated = 0;
  let grandTotalNoop = 0;

  for (const res of resultsByCompany) {
    console.log(`🏢 Company: ${res.companyName} (${res.companyId})`);
    console.log(`   Employees Analyzed: ${res.summary.totalEmployees}`);
    console.log(`   Actions: ${res.summary.toCreate} to create, ${res.summary.toUpdate} to update, ${res.summary.noop} no change`);
    console.log(`   Allocated: Before = ${res.summary.totalAllocatedBefore.toFixed(1)}, After = ${res.summary.totalAllocatedAfter.toFixed(1)}`);
    console.log(`   Used Total: ${res.summary.totalUsed.toFixed(1)}, Pending Total: ${res.summary.totalPending.toFixed(1)}`);
    console.log(`   Remaining: Before = ${res.summary.totalRemainingBefore.toFixed(1)}, After = ${res.summary.totalRemainingAfter.toFixed(1)}\n`);

    grandTotalEmployees += res.summary.totalEmployees;
    grandTotalCreated += res.summary.toCreate;
    grandTotalUpdated += res.summary.toUpdate;
    grandTotalNoop += res.summary.noop;
  }

  console.log(`Summary Across All Companies: ${grandTotalEmployees} employees (${grandTotalCreated} to create, ${grandTotalUpdated} to update, ${grandTotalNoop} no change).`);

  if (!isApply) {
    console.log('\n[DRY RUN COMPLETE] Zero database writes performed. Pass --apply to execute.');
    return;
  }

  console.log('\nExecuting atomic baseline migration...');
  const currentYear = new Date().getFullYear();
  let appliedTotal = 0;

  for (const res of resultsByCompany) {
    for (const plan of res.plans) {
      await prisma.$transaction(async (tx) => {
        let balanceId = plan.existingBalanceId;

        if (!balanceId) {
          const created = await tx.leaveBalance.create({
            data: {
              companyId: res.companyId,
              employeeId: plan.employeeId,
              type: 'LEAVE',
              name: 'Monthly Leave (1.5 Days/Mo)',
              allocated: plan.after.allocated,
              used: plan.after.used,
              pending: plan.after.pending,
              remaining: plan.after.remaining,
              monthlyAccrual: 1.5,
              year: currentYear,
            },
          });
          balanceId = created.id;
        } else {
          await tx.leaveBalance.update({
            where: { id: balanceId },
            data: {
              type: 'LEAVE',
              name: 'Monthly Leave (1.5 Days/Mo)',
              allocated: plan.after.allocated,
              used: plan.after.used,
              pending: plan.after.pending,
              remaining: plan.after.remaining,
              monthlyAccrual: 1.5,
            },
          });
        }

        await tx.leaveAdjustment.create({
          data: {
            companyId: res.companyId,
            employeeId: plan.employeeId,
            leaveBalanceId: balanceId,
            type: 'migration_baseline',
            mode: 'set_balance',
            beforeAllocated: plan.before.allocated,
            beforeUsed: plan.before.used,
            beforePending: plan.before.pending,
            beforeRemaining: plan.before.remaining,
            afterAllocated: plan.after.allocated,
            afterUsed: plan.after.used,
            afterPending: plan.after.pending,
            afterRemaining: plan.after.remaining,
            delta: plan.after.remaining - plan.before.remaining,
            reason: 'Leave Engine v2 baseline migration freeze',
            asOfDate: new Date(),
            createdById: 'system-migration',
          },
        });
      });

      appliedTotal++;
    }
  }

  console.log(`Successfully applied baseline migration to ${appliedTotal} employees across all companies!`);
}

if (process.argv[1]?.endsWith('leave-baseline.ts') || process.argv[1]?.endsWith('leave-baseline.js')) {
  run()
    .then(async () => {
      await prisma.$disconnect();
      process.exit(0);
    })
    .catch(async (e) => {
      console.error(e);
      await prisma.$disconnect();
      process.exit(1);
    });
}
