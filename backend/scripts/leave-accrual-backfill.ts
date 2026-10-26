import { LeaveAccrualService, getPeriodKeyIST } from '../src/services/leaveAccrual.service.js';
import { prisma } from '../src/config/prisma.js';

async function main() {
  const args = process.argv.slice(2);
  const isApply = args.includes('--apply');
  const isDryRun = !isApply;

  const periodArgIdx = args.indexOf('--period');
  const customPeriod = periodArgIdx !== -1 && args[periodArgIdx + 1] ? args[periodArgIdx + 1] : undefined;

  const targetPeriod = customPeriod || getPeriodKeyIST();

  console.log(`=== CMK HRMS MONTHLY LEAVE ACCRUAL (${isDryRun ? 'DRY RUN' : 'APPLY MODE'}) ===`);
  console.log(`Target Period: ${targetPeriod}`);
  console.log(`Mode: ${isDryRun ? 'Simulation only (pass --apply to execute)' : 'LIVE DATABASE WRITES'}\n`);

  try {
    const results = await LeaveAccrualService.runMonthlyAccrual({
      periodKey: targetPeriod,
      isDryRun,
      source: isDryRun ? 'manual' : 'monthly_job',
    });

    let grandTotalEligible = 0;
    let grandTotalCredited = 0;
    let grandTotalAlreadyCredited = 0;
    let grandTotalProbation = 0;

    for (const r of results) {
      console.log(`🏢 Company: ${r.companyName} (${r.companyId})`);
      console.log(`   Period: ${r.periodKey}`);
      console.log(`   Total Eligible: ${r.totalEligible}`);
      console.log(`   Credited (+1.5): ${r.creditedCount}`);
      console.log(`   Already Credited: ${r.skippedAlreadyCredited}`);
      console.log(`   Probation Skipped: ${r.skippedProbation}`);
      if (r.errors.length > 0) {
        console.log(`   ⚠️ Errors (${r.errors.length}):`, r.errors);
      }
      console.log('');

      grandTotalEligible += r.totalEligible;
      grandTotalCredited += r.creditedCount;
      grandTotalAlreadyCredited += r.skippedAlreadyCredited;
      grandTotalProbation += r.skippedProbation;
    }

    console.log(`Summary: ${grandTotalEligible} eligible, ${grandTotalCredited} to credit, ${grandTotalAlreadyCredited} already credited, ${grandTotalProbation} probation.`);

    if (isDryRun) {
      console.log('\n[DRY RUN COMPLETE] Zero database writes performed. Pass --apply to execute.');
    } else {
      console.log('\n[SUCCESS] Monthly accrual applied successfully.');
    }
  } catch (err) {
    console.error('Fatal accrual error:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
