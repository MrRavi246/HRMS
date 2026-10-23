import { prisma } from '../src/config/prisma.js';

interface MigrationStats {
  totalCandidates: number;
  candidatesWithJob: number;
  alreadyMigrated: number;
  toMigrate: number;
  migrated: number;
  errors: number;
}

const STATUS_STAGE_MAP: Record<string, string> = {
  applied: 'new',
  recommended: 'new',
  screening: 'shortlisted',
  screened: 'shortlisted',
  shortlisted: 'shortlisted',
  interview: 'interview_scheduled',
  in_interview: 'interview_scheduled',
  offered: 'offer_sent',
  offer_accepted: 'offer_accepted',
  offer_declined: 'offer_declined',
  hired: 'hired',
  rejected: 'rejected',
  withdrawn: 'withdrawn',
};

function mapStatusToStage(status: string): string {
  const normalized = (status || '').toLowerCase().trim();
  return STATUS_STAGE_MAP[normalized] || 'new';
}

async function run() {
  const isDryRun = process.argv.includes('--dry-run') || process.argv.includes('-d');
  console.log(`=== Candidate to JobApplication Migration (${isDryRun ? 'DRY RUN' : 'REAL RUN'}) ===`);

  const candidates = await prisma.candidate.findMany({
    select: {
      id: true,
      companyId: true,
      jobOpeningId: true,
      name: true,
      status: true,
      matchScore: true,
      createdAt: true,
    },
  });

  const stats: MigrationStats = {
    totalCandidates: candidates.length,
    candidatesWithJob: 0,
    alreadyMigrated: 0,
    toMigrate: 0,
    migrated: 0,
    errors: 0,
  };

  const toCreate: Array<{
    candidateId: string;
    companyId: string;
    jobOpeningId: string;
    stage: string;
    matchScore: number;
    createdAt: Date;
    name: string;
  }> = [];

  for (const c of candidates) {
    if (!c.jobOpeningId) {
      continue;
    }
    stats.candidatesWithJob++;

    const existing = await prisma.jobApplication.findUnique({
      where: {
        candidateId_jobOpeningId: {
          candidateId: c.id,
          jobOpeningId: c.jobOpeningId,
        },
      },
    });

    if (existing) {
      stats.alreadyMigrated++;
      continue;
    }

    stats.toMigrate++;
    const stage = mapStatusToStage(c.status);
    toCreate.push({
      candidateId: c.id,
      companyId: c.companyId,
      jobOpeningId: c.jobOpeningId,
      stage,
      matchScore: c.matchScore,
      createdAt: c.createdAt,
      name: c.name,
    });
  }

  console.log('--- Migration Analysis ---');
  console.log(`Total Candidates in DB: ${stats.totalCandidates}`);
  console.log(`Candidates assigned to a JobOpening: ${stats.candidatesWithJob}`);
  console.log(`Already have JobApplication record: ${stats.alreadyMigrated}`);
  console.log(`Pending migration: ${stats.toMigrate}`);

  if (toCreate.length === 0) {
    console.log('No candidate records need migration.');
    return;
  }

  if (isDryRun) {
    console.log('\n[DRY RUN] Would create the following JobApplication records:');
    for (const item of toCreate) {
      console.log(` - Candidate "${item.name}" (${item.candidateId}) -> Job ${item.jobOpeningId} with stage "${item.stage}"`);
    }
    console.log('\nDry run complete. No database changes were made.');
  } else {
    console.log('\n[REAL RUN] Creating JobApplication records...');
    for (const item of toCreate) {
      try {
        await prisma.jobApplication.create({
          data: {
            companyId: item.companyId,
            candidateId: item.candidateId,
            jobOpeningId: item.jobOpeningId,
            stage: item.stage,
            matchScore: item.matchScore,
            createdAt: item.createdAt,
          },
        });
        stats.migrated++;
        console.log(` ✓ Migrated Candidate "${item.name}" to JobApplication (${item.stage})`);
      } catch (err: any) {
        stats.errors++;
        console.error(` ✗ Error migrating candidate ${item.candidateId}:`, err.message);
      }
    }
    console.log(`\nMigration completed. Successfully created: ${stats.migrated}, Errors: ${stats.errors}`);
  }
}

run()
  .catch((err) => {
    console.error('Fatal error during migration:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
