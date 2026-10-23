import assert from 'assert';
import jwt from 'jsonwebtoken';
import http from 'http';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

const PORT = process.env.PORT || 5001;
const BASE_URL = `http://localhost:${PORT}`;

function makeRequest(
  method: string,
  path: string,
  token?: string,
  body?: any,
  headers: Record<string, string> = {}
): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const reqHeaders: Record<string, string> = { ...headers };
    if (token) {
      reqHeaders['Authorization'] = `Bearer ${token}`;
    }
    if (body && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }

    const req = http.request(
      `${BASE_URL}${path}`,
      {
        method,
        headers: reqHeaders,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let parsed = data;
          try {
            parsed = JSON.parse(data);
          } catch {}
          resolve({ status: res.statusCode || 0, body: parsed });
        });
      }
    );

    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runSecurityTests() {
  console.log('--- Running Recruitment Security & Privacy Tests ---');

  // Find real active employee and HR manager users
  const empUserRecord = await prisma.user.findFirst({
    where: { role: { name: 'employee' }, status: 'active' },
    include: { role: true },
  });

  const hrUserRecord = await prisma.user.findFirst({
    where: { role: { name: 'hr_manager' }, status: 'active' },
    include: { role: true },
  });

  if (!empUserRecord || !hrUserRecord) {
    throw new Error('Could not find active employee and hr_manager users in database.');
  }

  console.log(`Using Employee user: ${empUserRecord.email} (${empUserRecord.id}) [role: ${empUserRecord.role.name}]`);
  console.log(`Using HR user: ${hrUserRecord.email} (${hrUserRecord.id}) [role: ${hrUserRecord.role.name}]`);

  const employeeToken = jwt.sign(
    { userId: empUserRecord.id, companyId: empUserRecord.companyId, role: empUserRecord.role.name },
    env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const hrToken = jwt.sign(
    { userId: hrUserRecord.id, companyId: hrUserRecord.companyId, role: hrUserRecord.role.name },
    env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  // 1. Test /uploads/private/... is blocked with 403 Forbidden
  console.log('\n[Security Test 1] Direct access to /uploads/private/resumes/secret.pdf:');
  const staticPrivateRes = await makeRequest(
    'GET',
    '/uploads/private/resumes/test-file.pdf',
    employeeToken
  );
  console.log('Status:', staticPrivateRes.status, 'Response:', staticPrivateRes.body);
  assert.strictEqual(
    staticPrivateRes.status,
    403,
    'Direct access to /uploads/private must return HTTP 403 Forbidden'
  );
  console.log('✓ Direct static access to /uploads/private is completely blocked with 403!');

  // 2. Test non-HR user gets 403 on POST /api/v1/recruitment/resumes/bulk-upload
  console.log('\n[Security Test 2] Non-HR employee access to POST /api/v1/recruitment/resumes/bulk-upload:');
  const uploadRes = await makeRequest(
    'POST',
    '/api/v1/recruitment/resumes/bulk-upload',
    employeeToken
  );
  console.log('Status:', uploadRes.status, 'Response:', uploadRes.body);
  assert.strictEqual(
    uploadRes.status,
    403,
    'Non-HR user must receive HTTP 403 Forbidden on resume upload'
  );
  console.log('✓ Non-HR user gets 403 on bulk resume upload!');

  // 3. Test non-HR user gets 403 on GET /api/v1/recruitment/candidates/:id/resume
  console.log('\n[Security Test 3] Non-HR employee access to GET /api/v1/recruitment/candidates/some-id/resume:');
  const streamRes = await makeRequest(
    'GET',
    '/api/v1/recruitment/candidates/some-id/resume',
    employeeToken
  );
  console.log('Status:', streamRes.status, 'Response:', streamRes.body);
  assert.strictEqual(
    streamRes.status,
    403,
    'Non-HR user must receive HTTP 403 Forbidden on resume streaming'
  );
  console.log('✓ Non-HR user gets 403 on resume streaming!');

  // 4. Test HR user is authorized (doesn't get 403; gets 404 for non-existent candidate)
  console.log('\n[Security Test 4] HR user access to GET /api/v1/recruitment/candidates/non-existent/resume:');
  const hrStreamRes = await makeRequest(
    'GET',
    '/api/v1/recruitment/candidates/non-existent/resume',
    hrToken
  );
  console.log('Status:', hrStreamRes.status, 'Response:', hrStreamRes.body);
  assert.notStrictEqual(
    hrStreamRes.status,
    403,
    'HR user must NOT receive 403'
  );
  assert.strictEqual(
    hrStreamRes.status,
    404,
    'Non-existent candidate should return 404 for authorized HR'
  );
  // 5. Test non-HR user gets 403 on GET /api/v1/recruitment/jobs/:id/matches
  console.log('\n[Security Test 5] Non-HR employee access to GET /api/v1/recruitment/jobs/some-id/matches:');
  const matchesRes = await makeRequest('GET', '/api/v1/recruitment/jobs/some-id/matches', employeeToken);
  console.log('Status:', matchesRes.status, 'Response:', matchesRes.body);
  assert.strictEqual(matchesRes.status, 403, 'Non-HR user must receive HTTP 403 Forbidden on job matches');
  console.log('✓ Non-HR user gets 403 on job candidate matches!');

  // 6. Test non-HR user gets 403 on POST /api/v1/recruitment/jobs/:id/shortlist
  console.log('\n[Security Test 6] Non-HR employee access to POST /api/v1/recruitment/jobs/some-id/shortlist:');
  const shortlistRes = await makeRequest(
    'POST',
    '/api/v1/recruitment/jobs/some-id/shortlist',
    employeeToken,
    { candidateIds: ['cand-1'] }
  );
  console.log('Status:', shortlistRes.status, 'Response:', shortlistRes.body);
  assert.strictEqual(shortlistRes.status, 403, 'Non-HR user must receive HTTP 403 Forbidden on candidate shortlist');
  console.log('✓ Non-HR user gets 403 on candidate shortlisting!');

  // 7. Test non-HR user gets 403 on PATCH /api/v1/recruitment/applications/:id/stage
  console.log('\n[Security Test 7] Non-HR employee access to PATCH /api/v1/recruitment/applications/some-id/stage:');
  const stageRes = await makeRequest(
    'PATCH',
    '/api/v1/recruitment/applications/some-id/stage',
    employeeToken,
    { stage: 'shortlisted' }
  );
  console.log('Status:', stageRes.status, 'Response:', stageRes.body);
  assert.strictEqual(stageRes.status, 403, 'Non-HR user must receive HTTP 403 Forbidden on application stage change');
  console.log('✓ Non-HR user gets 403 on application stage change!');

  console.log('\n--- ALL RECRUITMENT SECURITY TESTS PASSED SUCCESSFULLY! ---');
  await prisma.$disconnect();
}

runSecurityTests().catch(async (err) => {
  console.error('Security test failed:', err);
  await prisma.$disconnect();
  process.exit(1);
});
