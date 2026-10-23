import { prisma } from '../config/prisma.js';
import { EventService } from '../services/event.service.js';
import { getIstToday, getNextOccurrence, yearsCompleted, parseMonthDay } from '../utils/celebrationDates.js';

async function main() {
  console.log('=== VERIFYING CELEBRATIONS LIVE DATA & PRIVACY ===');

  const todayIst = getIstToday();
  console.log(`Current IST Date: ${todayIst.dateStr} (Y: ${todayIst.year}, M: ${todayIst.month}, D: ${todayIst.day})`);

  // 1. Get company with active employees
  const companies = await prisma.company.findMany({
    select: { id: true, name: true, slug: true, _count: { select: { employees: true } } }
  });
  console.log('All Companies in DB:');
  for (const c of companies) {
    console.log(` - ${c.name} (${c.id}) [slug: ${c.slug}]: ${c._count.employees} employees`);
  }

  // Pick company with most employees
  const primaryCompany = [...companies].sort((a, b) => b._count.employees - a._count.employees)[0];
  const companyId = primaryCompany?.id || 'comp-cmk-01';
  console.log(`\nSelected Primary Company: ${primaryCompany?.name} (${companyId})`);

  // 2. Query EventService directly for 30 days
  const summary30 = await EventService.getCelebrationsSummary(companyId, { days: 30 });
  console.log('\n--- 30-Day Window API Response ---');
  console.log(`windowDays: ${summary30.windowDays}`);
  console.log(`generatedFor: ${summary30.generatedFor}`);
  console.log(`todayCount: ${summary30.todayCount}`);
  console.log(`counts:`, summary30.counts);
  console.log(`birthdays count: ${summary30.birthdays.length}`);
  console.log(`workAnniversaries count: ${summary30.workAnniversaries.length}`);
  console.log(`marriageAnniversaries count: ${summary30.marriageAnniversaries.length}`);

  // 3. Privacy Checks
  console.log('\n--- Privacy Auditing ---');
  let privacyViolation = false;

  for (const b of summary30.birthdays) {
    if ((b as any).birthYear !== undefined) {
      console.error(`VIOLATION: Birthday item contains birthYear:`, b);
      privacyViolation = true;
    }
    if ((b as any).ageTurned !== undefined) {
      console.error(`VIOLATION: Birthday item contains ageTurned:`, b);
      privacyViolation = true;
    }
    if ((b as any).age !== undefined) {
      console.error(`VIOLATION: Birthday item contains age:`, b);
      privacyViolation = true;
    }
    if (String(b.milestone).toLowerCase().includes('turns')) {
      console.error(`VIOLATION: Birthday milestone reveals age ("${b.milestone}"):`, b);
      privacyViolation = true;
    }
  }

  for (const m of summary30.marriageAnniversaries) {
    if ((m as any).marriageYear !== undefined) {
      console.error(`VIOLATION: Marriage anniversary contains marriageYear:`, m);
      privacyViolation = true;
    }
  }

  if (!privacyViolation) {
    console.log('✓ Privacy Verified: Zero birth years, zero ages, zero marriage years in API response payload.');
  }

  // 4. Inspect Sample Records
  if (summary30.birthdays.length > 0) {
    console.log('\nSample Birthday Item (First 2):');
    console.log(JSON.stringify(summary30.birthdays.slice(0, 2), null, 2));
  } else {
    console.log('\nNo birthdays in the 30-day window in live DB.');
  }

  if (summary30.workAnniversaries.length > 0) {
    console.log('\nSample Work Anniversary Item (First 2):');
    console.log(JSON.stringify(summary30.workAnniversaries.slice(0, 2), null, 2));
  } else {
    console.log('\nNo work anniversaries in the 30-day window in live DB.');
  }

  if (summary30.marriageAnniversaries.length > 0) {
    console.log('\nSample Marriage Anniversary Item (First 2):');
    console.log(JSON.stringify(summary30.marriageAnniversaries.slice(0, 2), null, 2));
  } else {
    console.log('\nNo marriage anniversaries in the 30-day window in live DB.');
  }

  // 5. Compare with 7-day and 90-day windows
  const summary7 = await EventService.getCelebrationsSummary(companyId, { days: 7 });
  const summary90 = await EventService.getCelebrationsSummary(companyId, { days: 90 });

  console.log('\n--- Window Comparisons ---');
  console.log(`7-day window counts:`, summary7.counts);
  console.log(`30-day window counts:`, summary30.counts);
  console.log(`90-day window counts:`, summary90.counts);

  // 6. Direct Database Sanity Check
  const totalActive = await prisma.employee.count({
    where: { companyId, status: 'active' }
  });
  const totalMasters = await prisma.employeeMaster.count({
    where: { companyId }
  });
  const mastersWithDob = await prisma.employeeMaster.count({
    where: { companyId, dateOfBirth: { not: null } }
  });
  const mastersWithMarriageDate = await prisma.employeeMaster.count({
    where: { companyId, marriageDate: { not: null } }
  });

  console.log('\n--- Live Database Stats ---');
  console.log(`Total active employees: ${totalActive}`);
  console.log(`Total employee masters: ${totalMasters}`);
  console.log(`Masters with Date of Birth: ${mastersWithDob}`);
  console.log(`Masters with Marriage Date: ${mastersWithMarriageDate}`);
}

main()
  .catch((e) => {
    console.error('Error running verification script:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
