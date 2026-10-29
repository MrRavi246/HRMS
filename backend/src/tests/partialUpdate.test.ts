import { prisma } from '../config/prisma.js';
import { EmployeeService } from '../services/employee.service.js';
import { AdminService } from '../services/admin.service.js';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${msg}`);
  }
  console.log(`✔ ${msg}`);
}

async function runPartialUpdateTests() {
  console.log('=== STARTING PARTIAL UPDATE & DB PERSISTENCE TEST SUITE ===\n');

  // Find a test employee
  const testEmp = await prisma.employee.findFirst({
    where: { companyId: { not: undefined } },
    include: { user: true, salaryStructure: true },
  });

  if (!testEmp) {
    console.warn('No employee found for partial update test, skipping DB integration.');
    return;
  }

  const companyId = testEmp.companyId;
  const originalDept = testEmp.department;
  const originalDesig = testEmp.designation;
  const originalBranch = testEmp.branch;
  const originalCode = testEmp.employeeCode;
  const originalId = testEmp.id;

  console.log(`Testing with employee: ${testEmp.employeeCode} (${testEmp.id})`);

  // Test 1: Partial Employee Update - Update only 'department'
  console.log('\nTest 1: Partial employee update - changing only department');
  const newDept = originalDept === 'QUALITY' ? 'PURCHASE' : 'QUALITY';
  const updatedEmp = await EmployeeService.updateEmployee(companyId, testEmp.id, {
    department: newDept,
  });

  assert(updatedEmp.department === newDept, `Department was updated to ${newDept}`);
  assert(updatedEmp.designation === originalDesig, 'Designation remained unchanged');
  assert(updatedEmp.branch === originalBranch, 'Branch remained unchanged');
  assert(updatedEmp.employeeCode === originalCode, 'Employee code remained unchanged');
  assert(updatedEmp.id === originalId, 'ID remained unchanged');

  // Revert department back
  await EmployeeService.updateEmployee(companyId, testEmp.id, {
    department: originalDept,
  });
  console.log('✔ Department successfully reverted to original value');

  // Test 2: Partial Compensation Update - Changing only banking details
  console.log('\nTest 2: Partial compensation update - changing only bankName and accountNumber');
  // First ensure employee has a baseline salary structure
  const baselineStructure = await EmployeeService.updateCompensation(companyId, testEmp.id, {
    grossSalary: 50000,
    basicSalary: 30000,
    hra: 15000,
    bankName: 'Initial State Bank',
    accountNumber: '111122223333',
  });

  // Now perform partial update changing ONLY bankName & accountNumber
  const updatedComp = await EmployeeService.updateCompensation(companyId, testEmp.id, {
    bankName: 'Kotak Mahindra Bank',
    accountNumber: '98765432101234',
  });

  assert(updatedComp.bankName === 'Kotak Mahindra Bank', 'Bank name updated to Kotak Mahindra Bank');
  assert(updatedComp.accountNumber === '98765432101234', 'Account number updated');
  assert(updatedComp.grossSalary === 50000, 'Gross salary preserved at 50,000 without resending');
  assert(updatedComp.basicSalary === 30000, 'Basic salary preserved at 30,000 without resending');
  assert(updatedComp.hra === 15000, 'HRA preserved at 15,000 without resending');

  // Revert bankName back
  await EmployeeService.updateCompensation(companyId, testEmp.id, {
    bankName: baselineStructure.bankName || 'Initial State Bank',
    grossSalary: baselineStructure.grossSalary,
    basicSalary: baselineStructure.basicSalary,
  });
  console.log('✔ Bank name successfully reverted');

  // Test 3: Partial Branch Update - Changing only weeklyOff
  console.log('\nTest 3: Partial branch update - changing only weeklyOff');
  const branch = await prisma.branch.findFirst({
    where: { companyId },
  });

  if (branch) {
    const originalWeeklyOff = branch.weeklyOff || 'Sunday';
    const originalBranchName = branch.name;
    const originalBranchCode = branch.code;

    const newWeeklyOff = originalWeeklyOff === 'Sunday' ? 'Saturday' : 'Sunday';
    const updatedBranch = await AdminService.updateBranch(companyId, branch.id, {
      weeklyOff: newWeeklyOff,
    });

    assert(updatedBranch.weeklyOff === newWeeklyOff, `Branch weeklyOff updated to ${newWeeklyOff}`);
    assert(updatedBranch.name === originalBranchName, 'Branch name remained unchanged');
    assert(updatedBranch.code === originalBranchCode, 'Branch code remained unchanged');

    // Revert weeklyOff back
    await AdminService.updateBranch(companyId, branch.id, {
      weeklyOff: originalWeeklyOff,
    });
    console.log('✔ Branch weeklyOff successfully reverted');
  }

  console.log('\n======================================================');
  console.log('🎉 ALL BACKEND PARTIAL UPDATE DB TESTS PASSED 100%!');
  console.log('======================================================\n');
}

runPartialUpdateTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Test suite failed:', err);
    process.exit(1);
  });
