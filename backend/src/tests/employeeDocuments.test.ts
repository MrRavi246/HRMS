import assert from 'assert';
import path from 'path';
import fs from 'fs';
import { prisma } from '../config/prisma.js';
import { EmployeeDocumentService } from '../services/employeeDocument.service.js';
import { verifyFileSignature, sanitizeFileName, DOCUMENT_STORAGE_DIR } from '../middleware/employeeDocumentUpload.middleware.js';

async function runTests() {
  console.log('🧪 Starting Employee Documents Test Suite...\n');

  // Test 1: Sanitize filenames
  console.log('[Test 1] Filename sanitization');
  const sanitized = sanitizeFileName('../../etc/passwd\0malicious file#$@!.pdf');
  assert.ok(!sanitized.includes('..'), 'Must strip directory traversal');
  assert.ok(!sanitized.includes('\0'), 'Must strip null bytes');
  assert.ok(sanitized.endsWith('.pdf'), 'Must preserve valid extension');
  console.log('  ✓ Filename properly sanitized:', sanitized);

  // Test 2: File signature / magic bytes validation
  console.log('\n[Test 2] Magic bytes verification');
  const tempDir = path.resolve(DOCUMENT_STORAGE_DIR, 'test_scratch');
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  // Valid PDF: starts with %PDF
  const validPdfPath = path.join(tempDir, 'valid.pdf');
  fs.writeFileSync(validPdfPath, Buffer.from('%PDF-1.4\n%test content\n'));
  const checkValidPdf = verifyFileSignature(validPdfPath, 'valid.pdf');
  assert.strictEqual(checkValidPdf.valid, true, 'Valid PDF header must pass');
  assert.strictEqual(checkValidPdf.detectedMime, 'application/pdf');
  console.log('  ✓ Valid PDF signature detected correctly');

  // Disguised malicious file (shell script renamed to .pdf)
  const fakePdfPath = path.join(tempDir, 'fake.pdf');
  fs.writeFileSync(fakePdfPath, Buffer.from('#!/bin/bash\nrm -rf /'));
  const checkFakePdf = verifyFileSignature(fakePdfPath, 'fake.pdf');
  assert.strictEqual(checkFakePdf.valid, false, 'Fake PDF must be rejected');
  assert.ok(checkFakePdf.error?.includes('signature does not match') || checkFakePdf.error?.includes('Invalid file'), 'Error message must explain failure');
  console.log('  ✓ Fake disguised PDF successfully caught and rejected:', checkFakePdf.error);

  // Empty file (0 bytes)
  const emptyFilePath = path.join(tempDir, 'empty.pdf');
  fs.writeFileSync(emptyFilePath, Buffer.alloc(0));
  const checkEmpty = verifyFileSignature(emptyFilePath, 'empty.pdf');
  assert.strictEqual(checkEmpty.valid, false, 'Empty file must be rejected');
  assert.ok(checkEmpty.error?.includes('empty'), 'Must specify empty file');
  console.log('  ✓ Empty file caught and rejected:', checkEmpty.error);

  // Clean up scratch files
  fs.unlinkSync(validPdfPath);
  fs.unlinkSync(fakePdfPath);
  fs.unlinkSync(emptyFilePath);
  fs.rmdirSync(tempDir);

  // Test 3: Document Types Master list
  console.log('\n[Test 3] Document Types Master list');
  const types = await EmployeeDocumentService.listDocumentTypes();
  assert.ok(types.length >= 16, `Expected at least 16 document types, got ${types.length}`);
  const aadhaar = types.find((t) => t.code === 'aadhaar');
  assert.ok(aadhaar, 'Aadhaar document type must exist');
  assert.strictEqual(aadhaar.isMandatory, true, 'Aadhaar must be mandatory');
  assert.strictEqual(aadhaar.hasDocumentNumber, true, 'Aadhaar must have document number');
  console.log(`  ✓ Found ${types.length} document types. Aadhaar mandatory status: ${aadhaar.isMandatory}`);

  // Test 4: List employee documents & mandatory checklist
  console.log('\n[Test 4] Employee documents list & checklist structure');
  const sampleEmp = await prisma.employee.findFirst({
    include: { user: true },
  });
  assert.ok(sampleEmp, 'Must have at least one employee in database');

  const empListing = await EmployeeDocumentService.listEmployeeDocuments(sampleEmp.companyId, sampleEmp.id);
  assert.ok(empListing.employee, 'Must return employee metadata');
  assert.ok(Array.isArray(empListing.documents), 'Must return documents array');
  assert.ok(Array.isArray(empListing.mandatoryChecklist), 'Must return mandatoryChecklist');
  assert.ok(empListing.metrics, 'Must return metrics');
  assert.ok(typeof empListing.metrics.completionPercentage === 'number', 'Metrics must have completion percentage');
  console.log(`  ✓ Listing retrieved for ${empListing.employee.name}. Completion: ${empListing.metrics.completionPercentage}%, Total mandatory types: ${empListing.metrics.mandatoryTotal}`);

  // Test 5: Role permission enforcement
  console.log('\n[Test 5] Role permission enforcement');
  const hrUser = {
    id: 'user-hr-test',
    name: 'HR Manager',
    email: 'hr@test.com',
    role: 'hr_manager',
    companyId: sampleEmp.companyId,
    status: 'active',
  } as any;

  const empUser = {
    id: sampleEmp.userId,
    name: sampleEmp.user?.name || 'Employee',
    email: sampleEmp.user?.email || 'emp@test.com',
    role: 'employee',
    companyId: sampleEmp.companyId,
    status: 'active',
    employee: { id: sampleEmp.id, employeeCode: sampleEmp.employeeCode },
  } as any;

  assert.strictEqual(EmployeeDocumentService.isElevated(hrUser), true, 'HR Manager must be elevated');
  assert.strictEqual(EmployeeDocumentService.isElevated(empUser), false, 'Employee must not be elevated');

  // Employee accessing another employee ID must throw FORBIDDEN
  let forbiddenCaught = false;
  try {
    EmployeeDocumentService.resolveEmployeeId('some-other-employee-id', empUser);
  } catch (err: any) {
    if (err.message.includes('FORBIDDEN')) forbiddenCaught = true;
  }
  assert.strictEqual(forbiddenCaught, true, 'Employee accessing other employee ID must throw FORBIDDEN');
  console.log('  ✓ Employee ownership isolation verified (cross-access correctly blocked)');

  console.log('\n🎉 ALL EMPLOYEE DOCUMENT BACKEND TESTS PASSED SUCCESSFULLY!\n');
}

runTests()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('❌ Test failed:', err);
    await prisma.$disconnect();
    process.exit(1);
  });

