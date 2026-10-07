import express from 'express';
import { AddressInfo } from 'net';
import fs from 'fs';
import path from 'path';
import { prisma } from '../config/prisma.js';
import faceRoutes from '../routes/face.routes.js';
import { env } from '../config/env.js';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  \x1b[32m✔ PASS\x1b[0m [${totalTests}] ${testName}`);
  } else {
    failedTests++;
    console.error(`  \x1b[31m✘ FAIL\x1b[0m [${totalTests}] ${testName}${detail ? ` (${detail})` : ''}`);
  }
}

async function run() {
  console.log('\n======================================================');
  console.log('   PHASE 2: SECURE FACE API & TENANT ISOLATION TESTS   ');
  console.log('======================================================\n');

  // 1. Setup Test Companies & Employees in Database
  console.log('Setting up multi-tenant test data in MySQL...');

  // Company A (CMK Enterprise)
  const companyA = await prisma.company.upsert({
    where: { slug: 'cmk-enterprise' },
    create: {
      id: 'comp-cmk-01',
      name: 'CMK Enterprise HQ',
      slug: 'cmk-enterprise',
      status: 'active',
    },
    update: { status: 'active' },
  });

  // Company B (Tenant B Corp)
  const companyB = await prisma.company.upsert({
    where: { slug: 'tenant-b-corp' },
    create: {
      id: 'comp-sec-test-b',
      name: 'Tenant B Corp',
      slug: 'tenant-b-corp',
      status: 'active',
    },
    update: { status: 'active' },
  });

  // Roles
  const empRole = await prisma.role.findFirst({ where: { name: 'employee' } }) || { id: 4 };

  // Employee A (Active in Company A)
  const userA = await prisma.user.upsert({
    where: { email: 'sec-emp-a@cmkindia.com' },
    create: {
      id: 'usr-sec-test-a',
      companyId: companyA.id,
      roleId: empRole.id,
      name: 'Sec Employee A (Active)',
      email: 'sec-emp-a@cmkindia.com',
      password: 'hash',
      status: 'active',
    },
    update: { status: 'active', companyId: companyA.id },
  });

  const empA = await prisma.employee.upsert({
    where: { id: 'emp-sec-test-a' },
    create: {
      id: 'emp-sec-test-a',
      companyId: companyA.id,
      userId: userA.id,
      employeeCode: 'SEC-A-01',
      department: 'Security A',
      designation: 'Officer',
      branch: 'HQ',
      status: 'active',
    },
    update: { status: 'active', companyId: companyA.id },
  });

  // Employee A-Inactive (Terminated in Company A)
  const userAInactive = await prisma.user.upsert({
    where: { email: 'sec-emp-a-inactive@cmkindia.com' },
    create: {
      id: 'usr-sec-test-a-inact',
      companyId: companyA.id,
      roleId: empRole.id,
      name: 'Sec Employee A (Exited)',
      email: 'sec-emp-a-inactive@cmkindia.com',
      password: 'hash',
      status: 'inactive',
    },
    update: { status: 'inactive', companyId: companyA.id },
  });

  const empAInactive = await prisma.employee.upsert({
    where: { id: 'emp-sec-test-a-inact' },
    create: {
      id: 'emp-sec-test-a-inact',
      companyId: companyA.id,
      userId: userAInactive.id,
      employeeCode: 'SEC-A-99',
      department: 'Security A',
      designation: 'Former Officer',
      branch: 'HQ',
      status: 'terminated',
    },
    update: { status: 'terminated', companyId: companyA.id },
  });

  // Employee B (Active in Company B)
  const userB = await prisma.user.upsert({
    where: { email: 'sec-emp-b@tenantb.com' },
    create: {
      id: 'usr-sec-test-b',
      companyId: companyB.id,
      roleId: empRole.id,
      name: 'Sec Employee B (Tenant B)',
      email: 'sec-emp-b@tenantb.com',
      password: 'hash',
      status: 'active',
    },
    update: { status: 'active', companyId: companyB.id },
  });

  const empB = await prisma.employee.upsert({
    where: { id: 'emp-sec-test-b' },
    create: {
      id: 'emp-sec-test-b',
      companyId: companyB.id,
      userId: userB.id,
      employeeCode: 'SEC-B-01',
      department: 'Operations B',
      designation: 'Lead',
      branch: 'Branch B',
      status: 'active',
    },
    update: { status: 'active', companyId: companyB.id },
  });

  // Read sample test face image
  const testFacePath = path.resolve(process.cwd(), 'test_lfw/david1.jpg');
  const testFaceBase64 = fs.readFileSync(testFacePath).toString('base64');

  // Spin up test server with Face API
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use('/api/v1/face', faceRoutes);

  const server = app.listen(0);
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1/face`;
  console.log(`Test server running at ${baseUrl}\n`);

  try {
    // ----------------------------------------------------
    // TEST 1: Unauthenticated Requests Rejected (HTTP 401)
    // ----------------------------------------------------
    console.log('[Suite 1: Authentication & Kiosk Registration]');

    const resUnauthPunch = await fetch(`${baseUrl}/match-punch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ face: testFaceBase64 }),
    });
    const dataUnauthPunch = await resUnauthPunch.json() as any;
    assert(
      resUnauthPunch.status === 401 && dataUnauthPunch.error === 'UNAUTHORIZED',
      'Unauthenticated request to /match-punch is rejected with 401 UNAUTHORIZED',
      `Got status ${resUnauthPunch.status}`
    );

    const resUnauthEnrolled = await fetch(`${baseUrl}/enrolled`, {
      method: 'GET',
    });
    assert(
      resUnauthEnrolled.status === 401,
      'Unauthenticated request to /enrolled is rejected with 401 UNAUTHORIZED',
      `Got status ${resUnauthEnrolled.status}`
    );

    const resUnauthEmployees = await fetch(`${baseUrl}/employees`, {
      method: 'GET',
    });
    assert(
      resUnauthEmployees.status === 401,
      'Unauthenticated request to /employees is rejected with 401 UNAUTHORIZED',
      `Got status ${resUnauthEmployees.status}`
    );

    // ----------------------------------------------------
    // TEST 2: Invalid / Tampered JWT Rejected (HTTP 401)
    // ----------------------------------------------------
    const resTampered = await fetch(`${baseUrl}/match-punch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.tampered.token',
      },
      body: JSON.stringify({ face: testFaceBase64 }),
    });
    assert(
      resTampered.status === 401,
      'Tampered/invalid Bearer token is rejected with 401 UNAUTHORIZED',
      `Got status ${resTampered.status}`
    );

    // ----------------------------------------------------
    // TEST 3: Kiosk Registration Security & Validation
    // ----------------------------------------------------
    // 3a. Missing Admin PIN
    const resNoPin = await fetch(`${baseUrl}/kiosk/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companySlug: 'cmk-enterprise' }),
    });
    assert(
      resNoPin.status === 422,
      'Kiosk registration without Admin PIN is rejected with 422 VALIDATION_ERROR'
    );

    // 3b. Wrong Admin PIN
    const resWrongPin = await fetch(`${baseUrl}/kiosk/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminPin: '9999', companySlug: 'cmk-enterprise' }),
    });
    assert(
      resWrongPin.status === 422,
      'Kiosk registration with incorrect Admin PIN is rejected with 422 VALIDATION_ERROR'
    );

    // 3c. Missing Company Identifier
    const resNoComp = await fetch(`${baseUrl}/kiosk/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminPin: '1234' }),
    });
    assert(
      resNoComp.status === 422,
      'Kiosk registration without Company identifier is rejected with 422 VALIDATION_ERROR'
    );

    // 3d. Non-existent Company Identifier
    const resBadComp = await fetch(`${baseUrl}/kiosk/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminPin: '1234', companySlug: 'nonexistent-company-slug' }),
    });
    assert(
      resBadComp.status === 404,
      'Kiosk registration with nonexistent Company is rejected with 404 NOT_FOUND'
    );

    // 3e. Valid Registration for Company A
    const resRegA = await fetch(`${baseUrl}/kiosk/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        adminPin: '1234',
        companySlug: 'cmk-enterprise',
        deviceName: 'Company A Main Kiosk',
        location: 'HQ Lobby',
      }),
    });
    const dataRegA = await resRegA.json() as any;
    assert(
      resRegA.status === 201 && !!dataRegA.data?.deviceToken && dataRegA.data?.companyId === companyA.id,
      'Valid registration for Company A succeeds with 201 and issues device JWT',
      `Got status ${resRegA.status}`
    );
    const tokenKioskA = dataRegA.data.deviceToken;

    // 3f. Valid Registration for Company B
    const resRegB = await fetch(`${baseUrl}/kiosk/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        adminPin: '1234',
        companySlug: 'tenant-b-corp',
        deviceName: 'Company B Branch Kiosk',
        location: 'Branch Entrance',
      }),
    });
    const dataRegB = await resRegB.json() as any;
    assert(
      resRegB.status === 201 && !!dataRegB.data?.deviceToken && dataRegB.data?.companyId === companyB.id,
      'Valid registration for Company B succeeds with 201 and issues device JWT',
      `Got status ${resRegB.status}`
    );
    const tokenKioskB = dataRegB.data.deviceToken;

    // ----------------------------------------------------
    // TEST 4: Strict Tenant Isolation on Employee Queries
    // ----------------------------------------------------
    console.log('\n[Suite 2: Strict Tenant Isolation]');

    // Company A kiosk querying employees
    const resListEmpA = await fetch(`${baseUrl}/employees`, {
      headers: { Authorization: `Bearer ${tokenKioskA}` },
    });
    const dataListEmpA = await resListEmpA.json() as any;
    const empIdsA = dataListEmpA.data.map((e: any) => e.id);
    assert(
      resListEmpA.status === 200 &&
      empIdsA.includes(empA.id) &&
      !empIdsA.includes(empB.id),
      'Company A Kiosk querying /employees sees Company A employees, 0 records from Company B'
    );

    // Company B kiosk querying employees
    const resListEmpB = await fetch(`${baseUrl}/employees`, {
      headers: { Authorization: `Bearer ${tokenKioskB}` },
    });
    const dataListEmpB = await resListEmpB.json() as any;
    const empIdsB = dataListEmpB.data.map((e: any) => e.id);
    assert(
      resListEmpB.status === 200 &&
      empIdsB.includes(empB.id) &&
      !empIdsB.includes(empA.id),
      'Company B Kiosk querying /employees sees Company B employees, 0 records from Company A'
    );

    // ----------------------------------------------------
    // TEST 5: Header Spoofing Resistance (X-Company-Id)
    // ----------------------------------------------------
    // Company A kiosk attempts to spoof X-Company-Id to Company B
    const resSpoofedHeader = await fetch(`${baseUrl}/employees`, {
      headers: {
        Authorization: `Bearer ${tokenKioskA}`,
        'X-Company-Id': companyB.id, // Attacker sends Company B ID
      },
    });
    const dataSpoofed = await resSpoofedHeader.json() as any;
    const spoofedIds = dataSpoofed.data.map((e: any) => e.id);
    assert(
      !spoofedIds.includes(empB.id) && spoofedIds.includes(empA.id),
      'Server ignores spoofed X-Company-Id header; token claims take strict precedence'
    );

    // ----------------------------------------------------
    // TEST 6: Cross-Tenant Enrollment Prevention
    // ----------------------------------------------------
    console.log('\n[Suite 3: Cross-Tenant & Lifecycle Biometric Enforcement]');

    // Company A kiosk attempts to enroll Company B employee
    const resCrossEnroll = await fetch(`${baseUrl}/enroll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenKioskA}`,
      },
      body: JSON.stringify({
        employeeId: empB.id, // belongs to Company B
        face: testFaceBase64,
      }),
    });
    assert(
      resCrossEnroll.status === 404,
      'Company A Kiosk cannot enroll employee belonging to Company B (404 NOT_FOUND)',
      `Got status ${resCrossEnroll.status}`
    );

    // ----------------------------------------------------
    // TEST 7: Inactive / Terminated Employee Enrollment Prevention
    // ----------------------------------------------------
    const resInactiveEnroll = await fetch(`${baseUrl}/enroll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenKioskA}`,
      },
      body: JSON.stringify({
        employeeId: empAInactive.id, // terminated employee
        face: testFaceBase64,
      }),
    });
    assert(
      resInactiveEnroll.status === 403,
      'Terminated/exited employee enrollment is rejected with 403 FORBIDDEN',
      `Got status ${resInactiveEnroll.status}`
    );

    // ----------------------------------------------------
    // TEST 8: Successful Authorized Enrollment (Company A)
    // ----------------------------------------------------
    const resEnrollA = await fetch(`${baseUrl}/enroll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenKioskA}`,
      },
      body: JSON.stringify({
        employeeId: empA.id,
        face: testFaceBase64,
      }),
    });
    const dataEnrollA = await resEnrollA.json() as any;
    assert(
      resEnrollA.status === 201 && dataEnrollA.data?.employeeId === empA.id,
      'Company A Kiosk successfully enrolls active Company A employee',
      `Got status ${resEnrollA.status}`
    );

    // Enroll Employee B in Company B with the same face photo
    const resEnrollB = await fetch(`${baseUrl}/enroll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenKioskB}`,
      },
      body: JSON.stringify({
        employeeId: empB.id,
        face: testFaceBase64,
      }),
    });
    assert(
      resEnrollB.status === 201,
      'Company B Kiosk successfully enrolls active Company B employee'
    );

    // ----------------------------------------------------
    // TEST 9: Cross-Tenant Attendance Matching Isolation
    // ----------------------------------------------------
    console.log('\n[Suite 4: Attendance Punch Tenant Isolation]');

    // Punch on Company A Kiosk with Employee A face
    const resPunchA = await fetch(`${baseUrl}/match-punch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenKioskA}`,
      },
      body: JSON.stringify({ face: testFaceBase64 }),
    });
    const dataPunchA = await resPunchA.json() as any;
    assert(
      resPunchA.status === 200 &&
      dataPunchA.data?.matched === true &&
      dataPunchA.data?.employee?.id === empA.id,
      'Company A Kiosk strictly matches Employee A and marks attendance in Company A'
    );

    // Punch on Company B Kiosk with Employee B face
    const resPunchB = await fetch(`${baseUrl}/match-punch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenKioskB}`,
      },
      body: JSON.stringify({ face: testFaceBase64 }),
    });
    const dataPunchB = await resPunchB.json() as any;
    assert(
      resPunchB.status === 200 &&
      dataPunchB.data?.matched === true &&
      dataPunchB.data?.employee?.id === empB.id,
      'Company B Kiosk strictly matches Employee B and marks attendance in Company B'
    );

    // ----------------------------------------------------
    // TEST 10: Inactive Employee Punch Rejection
    // ----------------------------------------------------
    // Now deactivate Employee A
    await prisma.employee.update({
      where: { id: empA.id },
      data: { status: 'terminated' },
    });

    const resPunchInactive = await fetch(`${baseUrl}/match-punch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenKioskA}`,
      },
      body: JSON.stringify({ face: testFaceBase64 }),
    });
    const dataPunchInactive = await resPunchInactive.json() as any;
    assert(
      dataPunchInactive.data?.matched === false || resPunchInactive.status === 403,
      'Deactivated/terminated employee face is rejected on attendance punch',
      `Status: ${resPunchInactive.status}, message: ${dataPunchInactive.message || dataPunchInactive.data?.message}`
    );

    // Revert Employee A back to active
    await prisma.employee.update({
      where: { id: empA.id },
      data: { status: 'active' },
    });

    // ----------------------------------------------------
    // TEST 11: Biometric Data Protection (No Raw Descriptors Exposed)
    // ----------------------------------------------------
    console.log('\n[Suite 5: Biometric Data Privacy]');

    const resEnrolledList = await fetch(`${baseUrl}/enrolled`, {
      headers: { Authorization: `Bearer ${tokenKioskA}` },
    });
    const dataEnrolledList = await resEnrolledList.json() as any;
    const rawStringified = JSON.stringify(dataEnrolledList);
    assert(
      !rawStringified.includes('faceDescriptor') &&
      !rawStringified.includes('sface_onnx_v1') &&
      !rawStringified.includes('descriptors'),
      'GET /enrolled NEVER exposes raw faceDescriptor or ONNX vector embeddings in response'
    );

    const resEmployeesList = await fetch(`${baseUrl}/employees`, {
      headers: { Authorization: `Bearer ${tokenKioskA}` },
    });
    const dataEmployeesList = await resEmployeesList.json() as any;
    const rawEmpString = JSON.stringify(dataEmployeesList);
    assert(
      !rawEmpString.includes('faceDescriptor'),
      'GET /employees NEVER exposes raw faceDescriptor JSON'
    );

    // ----------------------------------------------------
    // TEST 12: Rate Limiting Enforcement (HTTP 429)
    // ----------------------------------------------------
    console.log('\n[Suite 6: Rate Limiting Protection]');
    let hitRateLimit = false;
    for (let i = 0; i < 25; i++) {
      const resRateLimit = await fetch(`${baseUrl}/kiosk/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminPin: 'wrong_pin', companySlug: 'cmk-enterprise' }),
      });
      if (resRateLimit.status === 429) {
        hitRateLimit = true;
        break;
      }
    }
    assert(
      hitRateLimit,
      'Rapid repeated registration attempts trigger HTTP 429 TOO MANY REQUESTS'
    );

    // Clean up test enrollments
    await prisma.faceEnrollment.deleteMany({
      where: { employeeId: { in: [empA.id, empAInactive.id, empB.id] } },
    });
  } finally {
    server.close();
  }

  console.log('\n======================================================');
  console.log(`TOTAL TESTS: ${totalTests}`);
  console.log(`PASSED:      \x1b[32m${passedTests}\x1b[0m`);
  console.log(`FAILED:      ${failedTests > 0 ? `\x1b[31m${failedTests}\x1b[0m` : '0'}`);
  console.log('======================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal error during test run:', err);
  process.exit(1);
}).finally(() => {
  prisma.$disconnect();
});
