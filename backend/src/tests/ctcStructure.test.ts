import { BulkCtcUploadService } from '../services/bulkCtcUpload.service.js';
import { PayrollService } from '../services/payroll.service.js';
import { prisma } from '../config/prisma.js';
import xlsx from 'xlsx';

async function runTests() {
  console.log('--- Testing Per-Month CTC, Special Allowance, and Dual-Mode Salary Structure ---');

  // Test 1: Verify Template Generation
  const dummyCompany = await prisma.company.findFirst();
  if (!dummyCompany) {
    console.error('No company found to run test');
    process.exit(1);
  }

  const templateBuffer = await BulkCtcUploadService.generateTemplate(dummyCompany.id);
  const wb = xlsx.read(templateBuffer, { type: 'buffer' });
  const sheet = wb.Sheets['CTC Upload'];
  const rows: any[][] = xlsx.utils.sheet_to_json(sheet, { header: 1 });
  const headers = rows[0];

  console.log('Template Headers:', headers);
  if (!headers.includes('CTC (Per Month)*') && !headers.includes('Monthly CTC / Gross Salary*')) {
    throw new Error('Template does not include "Monthly CTC / Gross Salary*" or "CTC (Per Month)*"');
  }
  if (!headers.includes('Special Allowance')) {
    throw new Error('Template does not include "Special Allowance"');
  }
  console.log('✔ [PASS] 1. Template includes "Monthly CTC / Gross Salary*" and "Special Allowance"');

  // Test 2: Parse sheet with CTC (Per Month)* and Special Allowance
  const testData = [
    ['Employee Code*', 'CTC (Per Month)*', 'Basic*', 'HRA', 'Special Allowance'],
    ['TEST001', 50000, 25000, 15000, 10000],
  ];
  const testWb = xlsx.utils.book_new();
  const testWs = xlsx.utils.aoa_to_sheet(testData);
  xlsx.utils.book_append_sheet(testWb, testWs, 'Staff');
  const testBuf = xlsx.write(testWb, { type: 'buffer', bookType: 'xlsx' });

  const { rows: parsedRows } = BulkCtcUploadService.parseWorkbook(testBuf);
  if (parsedRows.length !== 1) {
    throw new Error(`Expected 1 parsed row, got ${parsedRows.length}`);
  }
  const r = parsedRows[0];
  if (r.ctc !== 50000 || r.basic !== 25000 || r.hra !== 15000 || r.otherAllowance !== 10000) {
    throw new Error(`Parsed row data mismatch: ${JSON.stringify(r)}`);
  }
  console.log('✔ [PASS] 2. Workbook parser recognizes Per Month CTC and Special Allowance');

  // Test 3: PayrollService.updateSalaryStructure with specialAllowance and monthlyCtc
  const dummyEmp = await prisma.employee.findFirst({
    where: { companyId: dummyCompany.id },
  });
  if (dummyEmp) {
    const updated = await PayrollService.updateSalaryStructure(dummyCompany.id, dummyEmp.id, {
      monthlyCtc: 50000,
      grossSalary: 50000,
      basicSalary: 25000,
      hra: 15000,
      specialAllowance: 10000,
    });
    if (updated.basicSalary !== 25000 || updated.hra !== 15000 || updated.specialAllowance !== 10000) {
      throw new Error(`Salary structure update mismatch: ${JSON.stringify(updated)}`);
    }
    console.log('✔ [PASS] 3. Database SalaryStructure successfully saves Basic, HRA, and Special Allowance');
  }

  console.log('\n========================================');
  console.log('All CTC & Salary Structure Tests Passed Successfully!');
  console.log('========================================');
}

runTests()
  .catch((e) => {
    console.error('Test failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
