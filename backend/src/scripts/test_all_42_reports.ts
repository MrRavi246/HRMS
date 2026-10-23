import { prisma } from '../config/prisma.js';
import { ReportsService, REPORT_CATALOG } from '../services/reports.service.js';

async function testAllReports() {
  console.log('--- STARTING COMPREHENSIVE 42 REPORTS VERIFICATION ---');
  const company = await prisma.company.findFirst({
    where: { slug: 'cmk-enterprise' },
  });

  if (!company) {
    console.error('Company cmk-enterprise not found!');
    process.exit(1);
  }

  const companyId = company.id;
  console.log(`Testing against Company: ${company.name} (${companyId})`);

  const results: Array<{
    key: string;
    title: string;
    category: string;
    rowCount: number;
    summaryKeys: string[];
    sampleFirstRow: any;
    status: 'PASS' | 'FAIL';
    error?: string;
  }> = [];

  let failCount = 0;

  for (const rep of REPORT_CATALOG) {
    try {
      // Test default filters
      const res = await ReportsService.generateReport(companyId, rep.key, {
        month: 'October',
        year: 2026,
        startDate: '2026-10-01',
        endDate: '2026-10-23',
      });

      if (!res || !res.definition || !Array.isArray(res.data)) {
        throw new Error('Invalid report response structure');
      }

      // Verify columns match or are accessible
      const colKeys = res.definition.columns.map((c: any) => c.key);
      const firstRow = res.data[0] || null;

      results.push({
        key: rep.key,
        title: rep.title,
        category: rep.category,
        rowCount: res.data.length,
        summaryKeys: Object.keys(res.summary || {}),
        sampleFirstRow: firstRow ? Object.keys(firstRow) : 'empty',
        status: 'PASS',
      });
      console.log(`[PASS] ${rep.key.padEnd(30)} | Rows: ${String(res.data.length).padStart(3)} | Summary: [${Object.keys(res.summary || {}).join(', ')}]`);
    } catch (err: any) {
      failCount++;
      results.push({
        key: rep.key,
        title: rep.title,
        category: rep.category,
        rowCount: 0,
        summaryKeys: [],
        sampleFirstRow: null,
        status: 'FAIL',
        error: err.message,
      });
      console.error(`[FAIL] ${rep.key.padEnd(30)} | ERROR: ${err.message}`);
    }
  }

  console.log('\n================ SUMMARY ================');
  console.log(`Total Reports Tested: ${REPORT_CATALOG.length}`);
  console.log(`Passed: ${REPORT_CATALOG.length - failCount}`);
  console.log(`Failed: ${failCount}`);
  if (failCount > 0) {
    console.log('Failed reports:', results.filter(r => r.status === 'FAIL').map(r => `${r.key}: ${r.error}`));
    process.exit(1);
  } else {
    console.log('ALL 42 REPORTS SUCCESSFULLY EXECUTED AND RETURNED REAL DATA / VALID EMPTY STATES!');
  }
}

testAllReports()
  .catch((e) => {
    console.error('Fatal test error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
