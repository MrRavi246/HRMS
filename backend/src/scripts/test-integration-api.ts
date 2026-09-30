import { prisma } from '../config/prisma.js';
import { IntegrationService } from '../services/integration.service.js';
import { hashIntegrationKey } from '../middleware/integrationAuth.middleware.js';

async function runIntegrationTests() {
  console.log('🧪 Starting Biometric Integration Server-Side Test Suite...\n');

  // 1. Get or create test company
  const company = await prisma.company.findFirst({ select: { id: true, name: true } });
  if (!company) {
    throw new Error('No company found in database to test with.');
  }
  console.log(`🏢 Using Company: ${company.name} (${company.id})`);

  // 2. Fetch a valid employee from the company for mapping test
  const testEmp = await prisma.employee.findFirst({
    where: { companyId: company.id },
    select: { id: true, employeeCode: true, user: { select: { name: true } } },
  });
  if (!testEmp) {
    throw new Error('No employee found to test mapping with.');
  }
  console.log(`👤 Using Sample Employee: ${testEmp.user.name} (Code: "${testEmp.employeeCode}")`);

  const testDeviceId = 'TEST-OFFICE-PC-01';
  const testDeviceName = 'Test Biometric Terminal PC';

  // 3. Register device
  console.log('\n--- 1. Testing Device Registration ---');
  const regResult = await IntegrationService.registerDevice(company.id, testDeviceId, testDeviceName);
  console.log('✅ Device registered successfully:', {
    deviceId: regResult.deviceId,
    apiKeyPrefix: regResult.apiKeyPrefix,
    apiKeyLength: regResult.apiKey.length,
    status: regResult.status,
  });

  const plainKey = regResult.apiKey;
  const keyHash = hashIntegrationKey(plainKey);

  // Verify hash matches
  const storedDevice = await prisma.attendanceIntegrationDevice.findUnique({
    where: { companyId_deviceId: { companyId: company.id, deviceId: testDeviceId } },
  });
  if (!storedDevice || storedDevice.apiKeyHash !== keyHash) {
    throw new Error('Stored API key hash does not match computed hash!');
  }
  console.log('✅ Stored SHA-256 hash verified in database');

  // 4. Test Heartbeat
  console.log('\n--- 2. Testing Heartbeat Probe ---');
  const hbResult = await IntegrationService.handleHeartbeat(storedDevice, {
    deviceId: testDeviceId,
    agentVersion: '1.0.0-test',
    hostname: 'DESKTOP-TEST-OFFICE',
    osInfo: 'Windows 11 Pro 64-bit',
    pendingRecords: 0,
    recordsSynced: 0,
    agentStatus: 'HEALTHY',
  });
  console.log('✅ Heartbeat acknowledged:', hbResult);

  // 5. Test Batch Sync Ingestion
  console.log('\n--- 3. Testing Batch Attendance Ingestion ---');
  const uniquePrefix = `test_${Date.now()}`;
  const validRecordId = `${uniquePrefix}_rec1`;
  const unmappedRecordId = `${uniquePrefix}_rec2`;

  const syncBatch = {
    deviceId: testDeviceId,
    requestId: `req_${uniquePrefix}`,
    cursor: '100',
    records: [
      {
        sourceRecordId: validRecordId,
        employeeCode: testEmp.employeeCode,
        logDateTime: '2026-09-30 09:15:00',
        direction: 'In',
        deviceSerialNumber: 'SN-TEST-9988',
        deviceIpAddress: '192.168.1.100',
        deviceId: '1',
      },
      {
        sourceRecordId: unmappedRecordId,
        employeeCode: 'NON_EXISTENT_99999',
        logDateTime: '2026-09-30 09:20:00',
        direction: 'In',
        deviceSerialNumber: 'SN-TEST-9988',
        deviceIpAddress: '192.168.1.100',
        deviceId: '1',
      },
    ],
  };

  const syncResult1 = await IntegrationService.processSyncBatch(storedDevice, syncBatch);
  console.log('✅ Batch 1 Result:', syncResult1);

  if (syncResult1.inserted !== 1 || syncResult1.rejected !== 1) {
    throw new Error(`Expected 1 inserted and 1 rejected, got: ${JSON.stringify(syncResult1)}`);
  }
  console.log('✅ Valid employee was successfully ingested; invalid employee was correctly rejected and logged.');

  // Verify attendance punch was created
  const punchLog = await prisma.attendancePunchLog.findUnique({
    where: { companyId_sourceRecordId: { companyId: company.id, sourceRecordId: validRecordId } },
  });
  if (!punchLog) {
    throw new Error('Punch log not found in database!');
  }
  console.log('✅ AttendancePunchLog recorded with idempotency key:', punchLog.sourceRecordId);

  // Verify sync error was created
  const syncError = await prisma.attendanceSyncError.findFirst({
    where: { companyId: company.id, sourceRecordId: unmappedRecordId },
  });
  if (!syncError || syncError.errorCode !== 'UNMAPPED_EMPLOYEE') {
    throw new Error('Expected UNMAPPED_EMPLOYEE error not found!');
  }
  console.log('✅ AttendanceSyncError recorded for unmapped employee:', syncError.errorMessage);

  // 6. Test Idempotency (Re-send identical batch)
  console.log('\n--- 4. Testing Idempotency & Duplicate Protection ---');
  const syncResult2 = await IntegrationService.processSyncBatch(storedDevice, syncBatch);
  console.log('✅ Batch 2 (Duplicate Retry) Result:', syncResult2);

  if (syncResult2.duplicates !== 1) {
    throw new Error(`Expected 1 duplicate, got: ${syncResult2.duplicates}`);
  }
  console.log('✅ Duplicate protection verified: already ingested record was skipped cleanly without duplication.');

  // 7. Test Admin Manual Sync Trigger
  console.log('\n--- 5. Testing Manual Sync Trigger ---');
  await IntegrationService.requestSync(company.id, storedDevice.id);
  const updatedDev = await prisma.attendanceIntegrationDevice.findUnique({ where: { id: storedDevice.id } });
  if (!updatedDev?.syncRequested) {
    throw new Error('syncRequested flag was not set to true!');
  }
  console.log('✅ Admin set syncRequested = true');

  // Test that heartbeat receives the sync request and clears it
  const hbResultAfterSyncReq = await IntegrationService.handleHeartbeat(updatedDev, {
    deviceId: testDeviceId,
    pendingRecords: 0,
  });
  console.log('✅ Heartbeat received syncRequested =', hbResultAfterSyncReq.syncRequested);
  if (!hbResultAfterSyncReq.syncRequested) {
    throw new Error('Agent heartbeat did not receive syncRequested flag!');
  }

  // 8. Test Key Regeneration
  console.log('\n--- 6. Testing Key Regeneration ---');
  const regenResult = await IntegrationService.regenerateKey(company.id, testDeviceId);
  console.log('✅ Key regenerated:', {
    deviceId: regenResult.deviceId,
    newKeyPrefix: regenResult.apiKeyPrefix,
  });

  // 9. Clean up test records
  console.log('\n--- 7. Cleanup Test Records ---');
  await prisma.attendancePunchLog.deleteMany({
    where: { companyId: company.id, sourceRecordId: { in: [validRecordId, unmappedRecordId] } },
  });
  await prisma.attendanceSyncError.deleteMany({
    where: { companyId: company.id, sourceRecordId: unmappedRecordId },
  });
  await prisma.attendanceSyncLog.deleteMany({
    where: { companyId: company.id, deviceId: testDeviceId },
  });
  await prisma.attendanceIntegrationDevice.deleteMany({
    where: { companyId: company.id, deviceId: testDeviceId },
  });
  console.log('✅ Test artifacts cleaned up cleanly.');

  console.log('\n🎉 ALL INTEGRATION SERVER-SIDE TESTS PASSED SUCCESSFULLY! 🎉\n');
}

runIntegrationTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Integration Test Failed:', err);
    process.exit(1);
  });
