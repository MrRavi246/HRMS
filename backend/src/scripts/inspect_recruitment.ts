import { prisma } from '../config/prisma.js';

async function main() {
  const cols: any = await prisma.$queryRawUnsafe('SHOW COLUMNS FROM job_openings');
  const exists = cols.some((c: any) => c.Field === 'description');
  if (!exists) {
    await prisma.$queryRawUnsafe('ALTER TABLE job_openings ADD COLUMN description TEXT NULL');
    console.log('Added description column to job_openings');
  } else {
    console.log('description column already exists on job_openings');
  }

  const candidateCount = await prisma.candidate.count();
  const candidates = await prisma.candidate.findMany();
  console.log('Total Candidates:', candidateCount);
  
  const statusCounts: Record<string, number> = {};
  for (const c of candidates) {
    statusCounts[c.status] = (statusCounts[c.status] || 0) + 1;
  }
  console.log('Candidate status distribution:', statusCounts);
  console.log('Candidates sample:', candidates.map(c => ({
    id: c.id,
    name: c.name,
    status: c.status,
    jobOpeningId: c.jobOpeningId,
    companyId: c.companyId
  })));
  
  await prisma.$disconnect();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
