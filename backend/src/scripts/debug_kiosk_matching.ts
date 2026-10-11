import { prisma } from '../config/prisma.js';
import { SFACE_COSINE_THRESHOLD, SFACE_MATCH_MARGIN } from '../services/face/FaceRecognitionService.js';

async function main() {
  const companyId = 'comp-cmk-01';
  console.log(`=== FACE KIOSK BIOMETRIC DIAGNOSTICS FOR ${companyId} ===`);
  console.log(`Configured Match Threshold (SFACE_COSINE_THRESHOLD): ${SFACE_COSINE_THRESHOLD}`);
  console.log(`Configured Ambiguity Margin (SFACE_MATCH_MARGIN): ${SFACE_MATCH_MARGIN}`);

  const totalEmployees = await prisma.employee.count({ where: { companyId } });
  console.log(`Total Employees in Company: ${totalEmployees}`);

  const activeEmployees = await prisma.employee.count({ where: { companyId, status: 'active' } });
  console.log(`Active Employees in Company: ${activeEmployees}`);

  const enrollments = await prisma.faceEnrollment.findMany({
    where: { companyId },
    include: {
      employee: {
        include: { user: { select: { name: true, email: true } } }
      }
    }
  });

  console.log(`Total Face Enrollments: ${enrollments.length}`);
  for (const fe of enrollments) {
    let desc: any = [];
    try {
      desc = JSON.parse(fe.faceDescriptor);
    } catch (_) {}
    const isArrayOfArrays = Array.isArray(desc) && Array.isArray(desc[0]);
    const sampleCount = isArrayOfArrays ? desc.length : (Array.isArray(desc) ? 1 : 0);
    const vectorDim = isArrayOfArrays ? desc[0].length : (Array.isArray(desc) ? desc.length : 0);

    console.log(` - Employee: ${fe.employee?.user?.name} (${fe.employee?.employeeCode}), Status: ${fe.employee?.status}, Samples: ${sampleCount}, Dim: ${vectorDim}, EnrolledAt: ${fe.enrolledAt}`);
  }

  await prisma.$disconnect();
}

main();
