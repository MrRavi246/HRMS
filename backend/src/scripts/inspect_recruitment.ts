import { prisma } from '../config/prisma.js';

async function main() {
  const jobCount = await prisma.jobOpening.count();
  const jobs = await prisma.jobOpening.findMany();
  console.log('Total JobOpenings:', jobCount);
  console.log('Jobs:', jobs.map(j => ({ id: j.id, title: j.title, status: j.status, companyId: j.companyId })));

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
