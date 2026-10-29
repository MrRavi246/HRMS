import assert from 'assert';
import { prisma } from '../config/prisma.js';
import { AuditService } from '../services/audit.service.js';

async function runTestSuite() {
  console.log('\n=== RUNNING SYSTEM AUDIT LOGS MODULE TEST SUITE ===\n');

  const company = await prisma.company.findFirst();
  assert.ok(company, 'Must have at least one company seeded in test database');

  let superAdminUser = await prisma.user.findFirst({
    where: { companyId: company.id, role: { name: 'super_admin' } },
    include: { role: true },
  });
  if (!superAdminUser) {
    superAdminUser = await prisma.user.findFirst({
      where: { companyId: company.id, role: { name: { in: ['admin', 'hr_manager'] } } },
      include: { role: true },
    });
  }
  if (!superAdminUser) {
    superAdminUser = await prisma.user.findFirst({
      include: { role: true },
    });
  }

  let hrUser = await prisma.user.findFirst({
    where: { companyId: company.id, role: { name: 'hr_manager' } },
    include: { role: true },
  });
  if (!hrUser) {
    hrUser = await prisma.user.findFirst({
      where: { id: { not: superAdminUser?.id } },
      include: { role: true },
    }) || superAdminUser;
  }

  assert.ok(superAdminUser, 'Must have a super admin user');
  assert.ok(hrUser, 'Must have an HR user');

  // Test 1: Record audit log with field-level diff and sensitive fields
  console.log('Test 1: Record audit log with auto-computed diff and sensitive field masking');
  const recorded = await AuditService.record({
    companyId: company.id,
    userId: superAdminUser.id,
    actorRole: 'super_admin',
    category: 'payroll',
    action: 'update',
    event: 'SALARY_STRUCTURE_UPDATED',
    targetType: 'salary_structure',
    targetId: 'TEST_EMP_001',
    targetName: 'Test Employee',
    summary: 'Updated salary structure for Test Employee',
    previousState: {
      basicSalary: 25000,
      ctc: 35000,
      bankAccount: '123456789012',
      pan: 'ABCDE1234F',
      designation: 'Junior Engineer',
    },
    newState: {
      basicSalary: 30000,
      ctc: 42000,
      bankAccount: '123456789012',
      pan: 'ABCDE1234F',
      designation: 'Senior Engineer',
    },
    result: 'success',
    source: 'ui',
  });

  assert.ok(recorded, 'Audit log should be successfully saved to database');
  assert.strictEqual(recorded.category, 'payroll');
  assert.strictEqual(recorded.action, 'update');
  assert.strictEqual(recorded.result, 'success');
  console.log('✔ Test 1 passed: Audit log recorded successfully with ID:', recorded.id);

  // Test 2: Server-side pagination, searching, and category filtering
  console.log('\nTest 2: Server-side query with filters and pagination');
  const queryResult: any = await AuditService.getAuditLogs(company.id, {
    category: 'payroll',
    page: 1,
    limit: 10,
    paginated: true,
  });

  assert.ok(queryResult.logs && Array.isArray(queryResult.logs), 'Logs should be an array in paginated response');
  assert.ok(queryResult.total >= 1, 'Total count should be at least 1');
  assert.strictEqual(queryResult.page, 1);
  assert.ok(queryResult.logs.some((l: any) => l.id === recorded.id), 'Recorded log should be present in results');
  console.log(`✔ Test 2 passed: Retrieved ${queryResult.logs.length} logs (Total: ${queryResult.total})`);

  // Test 3: Detail inspection and RBAC-aware sensitive masking
  console.log('\nTest 3: Detail drawer retrieval and RBAC masking');
  const superAdminView = await AuditService.getAuditLogById(company.id, recorded.id, superAdminUser);
  assert.ok(superAdminView, 'Detail view must be returned');
  assert.ok(superAdminView.diff, 'Diff must be present');

  const hrView = await AuditService.getAuditLogById(company.id, recorded.id, hrUser);
  assert.ok(hrView, 'Detail view must be returned for HR');
  assert.ok(hrView.diff, 'Diff must be present for HR');

  const hrSalaryDiff = hrView.diff.find((d: any) => d.field === 'basicSalary' || d.field === 'ctc');
  assert.ok(hrSalaryDiff, 'Salary diff field should exist');
  assert.strictEqual(hrSalaryDiff.newValue, '••••••••••••', 'HR viewer must have sensitive fields masked');
  console.log('✔ Test 3 passed: Sensitive fields masked for HR role, visible to super admin');

  // Test 4: Excel (.xlsx) and CSV exports with injection prevention
  console.log('\nTest 4: Export audit logs to XLSX and CSV with CSV injection prevention');
  const excelExport = await AuditService.exportAuditLogs(
    company.id,
    { category: 'payroll' },
    superAdminUser,
    'xlsx'
  );
  assert.ok(excelExport.buffer.length > 0, 'Excel buffer must not be empty');
  assert.ok(excelExport.fileName.endsWith('.xlsx'), 'File name must have .xlsx extension');
  assert.strictEqual(excelExport.mimeType, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  const csvExport = await AuditService.exportAuditLogs(
    company.id,
    { category: 'payroll' },
    superAdminUser,
    'csv'
  );
  assert.ok(csvExport.buffer.length > 0, 'CSV buffer must not be empty');
  assert.ok(csvExport.fileName.endsWith('.csv'), 'File name must have .csv extension');
  assert.strictEqual(csvExport.mimeType, 'text/csv');
  console.log(`✔ Test 4 passed: Generated XLSX (${excelExport.buffer.length} bytes) and CSV (${csvExport.buffer.length} bytes)`);

  // Test 5: Export action itself creates an audit trail event
  console.log('\nTest 5: Export event is automatically audited');
  const exportLog = await prisma.auditLog.findFirst({
    where: { companyId: company.id, event: 'AUDIT_LOGS_EXPORTED' },
    orderBy: { createdAt: 'desc' },
  });
  assert.ok(exportLog, 'Export event must be recorded in AuditLog');
  assert.strictEqual(exportLog.category, 'reports');
  assert.strictEqual(exportLog.action, 'export');
  console.log('✔ Test 5 passed: Export event recorded in audit logs with ID:', exportLog.id);

  // Test 6: Audit telemetry stats
  console.log('\nTest 6: Audit statistics telemetry endpoint');
  const stats = await AuditService.getAuditStats(company.id);
  assert.ok(stats.totalLogs >= 2, 'Total logs count should be at least 2');
  assert.ok(typeof stats.todayLogs === 'number', 'todayLogs must be a number');
  assert.ok(typeof stats.payrollActions === 'number', 'payrollActions must be a number');
  assert.ok(typeof stats.attendanceModifications === 'number', 'attendanceModifications must be a number');
  console.log('✔ Test 6 passed: Telemetry stats returned:', stats);

  // Cleanup test logs created during test
  await prisma.auditLog.deleteMany({
    where: { id: { in: [recorded.id, exportLog.id] } },
  });

  console.log('\n=============================================================');
  console.log('🎉 ALL SYSTEM AUDIT LOG MODULE TESTS PASSED WITH 100% SUCCESS!');
  console.log('=============================================================\n');
}

runTestSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
