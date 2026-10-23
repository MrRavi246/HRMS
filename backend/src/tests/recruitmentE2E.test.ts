import assert from 'assert';
import jwt from 'jsonwebtoken';
import http from 'http';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

const PORT = process.env.PORT || 5001;
const BASE_URL = `http://localhost:${PORT}`;

function makeMultipartUpload(
  token: string,
  files: Array<{ filename: string; contentType: string; content: string | Buffer }>
): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
    const CRLF = '\r\n';

    let bodyBuffer = Buffer.alloc(0);

    for (const f of files) {
      const header =
        `--${boundary}${CRLF}` +
        `Content-Disposition: form-data; name="files"; filename="${f.filename}"${CRLF}` +
        `Content-Type: ${f.contentType}${CRLF}${CRLF}`;
      const footer = CRLF;

      const fileBuf = Buffer.isBuffer(f.content) ? f.content : Buffer.from(f.content, 'utf-8');
      bodyBuffer = Buffer.concat([bodyBuffer, Buffer.from(header), fileBuf, Buffer.from(footer)]);
    }

    bodyBuffer = Buffer.concat([bodyBuffer, Buffer.from(`--${boundary}--${CRLF}`)]);

    const req = http.request(
      `${BASE_URL}/api/v1/recruitment/resumes/bulk-upload`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': bodyBuffer.length,
        },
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
    req.write(bodyBuffer);
    req.end();
  });
}

async function runE2ETest() {
  console.log('--- Running Recruitment E2E Integration Test ---');

  const hrUserRecord = await prisma.user.findFirst({
    where: { role: { name: 'hr_manager' }, status: 'active' },
    include: { role: true },
  });

  if (!hrUserRecord) throw new Error('HR manager user not found.');

  const hrToken = jwt.sign(
    { userId: hrUserRecord.id, companyId: hrUserRecord.companyId, role: hrUserRecord.role.name },
    env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  const syntheticPdfContent = `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n185\n%%EOF`;

  console.log('\n[E2E 1] Uploading synthetic resume PDF to bulk upload endpoint...');
  const uploadRes = await makeMultipartUpload(hrToken, [
    {
      filename: 'Vikram_Patel_CNC.pdf',
      contentType: 'application/pdf',
      content: syntheticPdfContent,
    },
  ]);

  console.log('Upload HTTP Status:', uploadRes.status);
  console.log('Upload Response:', JSON.stringify(uploadRes.body, null, 2));

  assert.strictEqual(uploadRes.status, 200);
  assert.strictEqual(uploadRes.body.success, true);
  assert.strictEqual(uploadRes.body.data.summary.created, 1);
  const createdCandidateId = uploadRes.body.data.results[0].candidateId;
  assert.ok(createdCandidateId, 'Candidate ID should be returned');
  console.log('✓ Candidate successfully created in DB with ID:', createdCandidateId);

  // Verify candidate in DB
  const candidate = await prisma.candidate.findUnique({
    where: { id: createdCandidateId },
  });
  console.log('\n[E2E 2] Verifying Candidate record in DB:');
  console.log('Name:', candidate?.name);
  console.log('Email:', candidate?.email);
  console.log('Resume File Name:', candidate?.resumeFileName);
  console.log('Resume File Hash:', candidate?.resumeFileHash);
  console.log('Parse Status:', candidate?.parseStatus);

  assert.ok(candidate?.name.includes('Vikram') || candidate?.name.includes('Patel'));
  assert.ok(candidate?.resumeFileName, 'Resume file name must be stored');
  assert.ok(candidate?.resumeFileHash, 'Resume file hash must be stored');

  // Test duplicate detection by re-uploading the exact same resume
  console.log('\n[E2E 3] Testing duplicate detection with onDuplicate = skip...');
  const duplicateRes = await makeMultipartUpload(hrToken, [
    {
      filename: 'Vikram_Patel_Copy.pdf',
      contentType: 'application/pdf',
      content: syntheticPdfContent,
    },
  ]);

  console.log('Duplicate upload status:', duplicateRes.status);
  console.log('Duplicate upload summary:', duplicateRes.body.data?.summary);
  assert.strictEqual(duplicateRes.body.data.summary.duplicate, 1);
  assert.strictEqual(duplicateRes.body.data.summary.created, 0);
  assert.strictEqual(duplicateRes.body.data.results[0].result, 'duplicate');
  console.log('✓ Duplicate resume was successfully detected and skipped!');

  // Cleanup test candidate from DB
  console.log('\n[E2E 4] Cleaning up test candidate from DB...');
  await prisma.candidate.delete({ where: { id: createdCandidateId } });
  console.log('✓ Test candidate cleaned up cleanly.');

  console.log('\n--- ALL E2E RECRUITMENT TESTS PASSED SUCCESSFULLY! ---');
  await prisma.$disconnect();
}

runE2ETest().catch(async (err) => {
  console.error('E2E test failed:', err);
  await prisma.$disconnect();
  process.exit(1);
});
