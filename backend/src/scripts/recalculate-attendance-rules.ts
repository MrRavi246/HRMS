/**
 * Recalculates historical attendance record statuses across all companies
 * using the unified late-in / early-out half-day + approved 1-hr permission rule.
 *
 * Usage:
 *   ./backend/node_modules/.bin/tsx backend/src/scripts/recalculate-attendance-rules.ts [companyId]
 */
import 'dotenv/config';
import { prisma } from '../config/prisma.js';
import { AttendanceService } from '../services/attendance.service.js';

async function main() {
  const companyId = process.argv[2];
  console.log('[Recalc] Starting historical attendance recalculation...', {
    companyId: companyId || 'ALL',
  });

  const before = await prisma.attendance.groupBy({
    by: ['status'],
    ...(companyId ? { where: { companyId } } : {}),
    _count: { _all: true },
  });
  console.log('[Recalc] Before status counts:', JSON.stringify(before));

  const summary = await AttendanceService.recalculateAttendanceStatuses(companyId);
  console.log('[Recalc] Summary:', JSON.stringify(summary));

  const after = await prisma.attendance.groupBy({
    by: ['status'],
    ...(companyId ? { where: { companyId } } : {}),
    _count: { _all: true },
  });
  console.log('[Recalc] After status counts:', JSON.stringify(after));

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error('[Recalc] Failed:', err);
  await prisma.$disconnect();
  process.exit(1);
});
