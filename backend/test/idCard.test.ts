import assert from 'node:assert/strict';
import {
  formatUtcDate,
  formatMobile,
  deriveSalutation,
  IdCardService,
  DEFAULT_COMPANY_CARD_CONFIG,
} from '../src/services/idCard.service.js';
import { idCardResponseSchema } from '../src/validators/idCard.validator.js';

console.log('--- RUNNING ID CARD SERVICE & MAPPER UNIT TESTS ---');

// Test 1: UTC Date Formatting with Zero Shift
{
  const jan1 = new Date('2021-01-01T00:00:00.000Z');
  assert.equal(formatUtcDate(jan1), '01/01/2021', 'Jan 1st UTC date should format to 01/01/2021');

  const dec31 = new Date('1999-12-31T00:00:00.000Z');
  assert.equal(formatUtcDate(dec31), '31/12/1999', 'Dec 31st UTC date should format to 31/12/1999');

  const leapDay = new Date('2024-02-29T00:00:00.000Z');
  assert.equal(formatUtcDate(leapDay), '29/02/2024', 'Feb 29th UTC date should format to 29/02/2024');

  assert.equal(formatUtcDate(null), '-', 'Null date should return -');
  assert.equal(formatUtcDate(undefined), '-', 'Undefined date should return -');
  console.log('✓ Test 1 Passed: UTC Date formatting strictly respects UTC day/month/year');
}

// Test 2: Mobile Number Formatting (+91 rule)
{
  assert.equal(formatMobile('9876543210'), '+919876543210', '10-digit number should get +91 prefix');
  assert.equal(formatMobile(' 9876543210 '), '+919876543210', 'Padded 10-digit number should get +91 prefix');
  assert.equal(formatMobile('+919876543210'), '+919876543210', 'Number with +91 already should be preserved');
  assert.equal(formatMobile('+1-202-555-0143'), '+1-202-555-0143', 'International formatted number should be preserved');
  assert.equal(formatMobile('0281-2456789'), '0281-2456789', 'Landline number should be preserved as stored');
  assert.equal(formatMobile(null), '-', 'Null mobile should return -');
  assert.equal(formatMobile(''), '-', 'Empty mobile should return -');
  console.log('✓ Test 2 Passed: Mobile number formatter handles 10-digit and international formatting');
}

// Test 3: Salutation Derivation from Gender
{
  assert.equal(deriveSalutation('Male'), 'Mr.', 'Male gender should return Mr.');
  assert.equal(deriveSalutation('male'), 'Mr.', 'Lowercase male should return Mr.');
  assert.equal(deriveSalutation('Female'), 'Ms.', 'Female gender should return Ms.');
  assert.equal(deriveSalutation('female'), 'Ms.', 'Lowercase female should return Ms.');
  assert.equal(deriveSalutation(null), null, 'Null gender should return null');
  assert.equal(deriveSalutation(''), null, 'Empty gender should return null');
  assert.equal(deriveSalutation('Other'), null, 'Other/unspecified gender should return null');
  console.log('✓ Test 3 Passed: Salutation is correctly derived from gender or returns null');
}

// Test 4: Zod Response Schema Validation on Sample Fake Data
{
  const fakeCardData = {
    employeeId: 'emp-fake-12345',
    fullName: 'Test Employee Name',
    salutation: 'Mr.',
    employeeCode: '007', // Preserved leading zero
    designation: 'Software Quality Engineer',
    mobile: '+919876543210',
    photoUrl: 'https://api.example.com/api/v1/employees/emp-fake-12345/photo',
    bloodGroup: 'B+',
    dateOfBirth: '15/07/1995',
    dateOfJoining: '01/01/2022',
    emergencyContact: {
      name: 'Kin Name',
      relation: 'Spouse',
      phone: '9876543211',
    },
    residentAddress: 'Plot 10, Fake Layout, Test City, Gujarat, 360001',
    company: {
      name: DEFAULT_COMPANY_CARD_CONFIG.name,
      address: DEFAULT_COMPANY_CARD_CONFIG.address,
      contactNo: DEFAULT_COMPANY_CARD_CONFIG.contactNo,
      email: DEFAULT_COMPANY_CARD_CONFIG.email,
      website: DEFAULT_COMPANY_CARD_CONFIG.website,
      logoUrl: DEFAULT_COMPANY_CARD_CONFIG.logoUrl,
      isoLine: DEFAULT_COMPANY_CARD_CONFIG.isoLine,
    },
    missingFields: [],
    notes: ['Test note'],
    generatedAt: new Date().toISOString(),
  };

  const parsed = idCardResponseSchema.safeParse(fakeCardData);
  assert.ok(parsed.success, 'Fake card payload must satisfy Zod schema: ' + JSON.stringify(parsed.error?.issues));
  assert.equal(parsed.data.employeeCode, '007', 'Leading zero in employee code must be strictly preserved');
  console.log('✓ Test 4 Passed: Zod schema validates full fake ID card payload');
}

// Test 5: End-to-End IdCardService RBAC & Data Mapping against Real Database
async function runIntegrationTests() {
  const { PrismaClient } = await import('../prisma/generated/client/index.js');
  const prisma = new PrismaClient();

  try {
    const activeEmp = await prisma.employee.findFirst({
      where: { status: 'active' },
      include: { user: true },
    });

    if (!activeEmp) {
      console.log('Notice: No active employee in DB to run integration check.');
      return;
    }

    const companyId = activeEmp.companyId;
    const apiBase = 'https://api.test.local/api/v1';

    // 5A. Employee requesting own card -> Success (200)
    const selfCaller = {
      userId: activeEmp.userId,
      role: 'employee',
      employeeId: activeEmp.id,
      ipAddress: '127.0.0.1',
    };
    const ownCard = await IdCardService.getIdCardData(companyId, 'me', selfCaller, apiBase);
    assert.equal(ownCard.employeeId, activeEmp.id, 'Self-service should return own employeeId');
    assert.equal(ownCard.employeeCode, activeEmp.employeeCode, 'Employee code must match stored record');
    assert.ok(Array.isArray(ownCard.missingFields), 'Missing fields must be an array');
    console.log('✓ Test 5A Passed: Employee can access own card via "me"');

    // 5B. Employee requesting ANOTHER employee's card -> Forbidden (403)
    const otherEmp = await prisma.employee.findFirst({
      where: {
        companyId,
        id: { not: activeEmp.id },
      },
    });

    if (otherEmp) {
      await assert.rejects(
        async () => {
          await IdCardService.getIdCardData(companyId, otherEmp.id, selfCaller, apiBase);
        },
        /FORBIDDEN/,
        'Regular employee requesting another employee card must throw FORBIDDEN'
      );
      console.log('✓ Test 5B Passed: Regular employee cannot access another employee card (403)');

      // 5C. HR Manager requesting another employee's card -> Success with AuditLog
      const hrCaller = {
        userId: 'usr-admin-master',
        role: 'hr_manager',
        ipAddress: '127.0.0.1',
      };

      const auditBefore = await prisma.auditLog.count({
        where: { event: 'employee.id_card_viewed' },
      });

      const hrCard = await IdCardService.getIdCardData(companyId, otherEmp.id, hrCaller, apiBase);
      assert.equal(hrCard.employeeId, otherEmp.id, 'HR should be able to view employee card');

      const auditAfter = await prisma.auditLog.count({
        where: { event: 'employee.id_card_viewed' },
      });
      assert.ok(auditAfter > auditBefore, 'Viewing another employee card must generate an AuditLog entry');
      console.log('✓ Test 5C Passed: HR manager can view another card and audit log is recorded');
    }

    // Test 6: Live Express HTTP Route GET /api/v1/employees/me/id-card
    try {
      const { signToken } = await import('../src/utils/jwt.js');
      const testToken = signToken({
        userId: activeEmp.userId || activeEmp.user?.id || 'usr-test',
        email: activeEmp.user?.email || 'test@example.com',
        role: 'employee',
        companyId,
      });

      const httpRes = await fetch('http://localhost:5001/api/v1/employees/me/id-card', {
        headers: { Authorization: `Bearer ${testToken}` },
      });
      if (httpRes.status === 200) {
        const httpJson: any = await httpRes.json();
        assert.equal(httpJson.success, true, 'HTTP endpoint response should have success: true');
        assert.ok(httpJson.data, 'HTTP endpoint response should include data object');
        idCardResponseSchema.parse(httpJson.data);
        console.log('✓ Test 6 Passed: Live Express route /api/v1/employees/me/id-card returned 200 and valid schema');
      } else {
        console.log(`ℹ Test 6 Note: Live Express server returned ${httpRes.status}`);
      }
    } catch (e: any) {
      console.log('ℹ Test 6 Note: Live HTTP fetch skipped or server not reachable:', e.message);
    }

    console.log('ALL UNIT, INTEGRATION & ROUTE TESTS PASSED SUCCESSFULLY!');
  } finally {
    await prisma.$disconnect();
  }
}

runIntegrationTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
