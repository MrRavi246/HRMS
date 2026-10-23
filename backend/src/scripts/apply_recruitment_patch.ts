import { prisma } from '../config/prisma.js';

async function addColSafe(table: string, col: string, def: string) {
  const existing: any[] = await prisma.$queryRawUnsafe(`SHOW COLUMNS FROM \`${table}\` LIKE '${col}'`);
  if (!existing || existing.length === 0) {
    console.log(`Adding column ${col} to ${table}...`);
    await prisma.$queryRawUnsafe(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${def}`);
  }
}

async function addIdxSafe(table: string, idx: string, cols: string) {
  const existing: any[] = await prisma.$queryRawUnsafe(`SHOW INDEX FROM \`${table}\` WHERE Key_name = '${idx}'`);
  if (!existing || existing.length === 0) {
    console.log(`Adding index ${idx} to ${table}...`);
    await prisma.$queryRawUnsafe(`ALTER TABLE \`${table}\` ADD INDEX \`${idx}\` (${cols})`);
  }
}

async function main() {
  console.log('Ensuring columns on existing tables...');

  // job_openings
  await addColSafe('job_openings', 'requiredSkills', 'JSON NULL');
  await addColSafe('job_openings', 'preferredSkills', 'JSON NULL');
  await addColSafe('job_openings', 'minExperienceYears', 'DOUBLE NULL');
  await addColSafe('job_openings', 'maxExperienceYears', 'DOUBLE NULL');
  await addColSafe('job_openings', 'educationRequired', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');

  // candidates
  await addColSafe('candidates', 'phoneNormalized', 'VARCHAR(15) COLLATE utf8mb4_unicode_ci NULL');
  await addColSafe('candidates', 'totalExperienceYears', 'DOUBLE NULL');
  await addColSafe('candidates', 'currentDesignation', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');
  await addColSafe('candidates', 'currentLocation', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');
  await addColSafe('candidates', 'education', 'JSON NULL');
  await addColSafe('candidates', 'currentCtc', 'DOUBLE NULL');
  await addColSafe('candidates', 'expectedCtc', 'DOUBLE NULL');
  await addColSafe('candidates', 'noticePeriodDays', 'INT NULL');
  await addColSafe('candidates', 'resumeFileName', 'VARCHAR(255) COLLATE utf8mb4_unicode_ci NULL');
  await addColSafe('candidates', 'resumeFileHash', 'VARCHAR(64) COLLATE utf8mb4_unicode_ci NULL');
  await addColSafe('candidates', 'resumeText', 'LONGTEXT COLLATE utf8mb4_unicode_ci NULL');
  await addColSafe('candidates', 'parseStatus', "VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'manual'");
  await addColSafe('candidates', 'parseConfidence', 'DOUBLE NULL');
  await addColSafe('candidates', 'parseNotes', 'TEXT COLLATE utf8mb4_unicode_ci NULL');
  await addColSafe('candidates', 'needsReview', 'TINYINT(1) NOT NULL DEFAULT 0');
  await addColSafe('candidates', 'createdById', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');
  await addColSafe('candidates', 'employeeId', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');
  await addColSafe('candidates', 'isArchived', 'TINYINT(1) NOT NULL DEFAULT 0');

  await addIdxSafe('candidates', 'candidates_companyId_resumeFileHash_idx', '`companyId`, `resumeFileHash`');
  await addIdxSafe('candidates', 'candidates_companyId_phoneNormalized_idx', '`companyId`, `phoneNormalized`');
  await addIdxSafe('candidates', 'candidates_isArchived_idx', '`isArchived`');

  // employees
  await addColSafe('employees', 'probationMonths', 'INT NOT NULL DEFAULT 0');
  await addColSafe('employees', 'probationStartDate', 'DATE NULL');
  await addColSafe('employees', 'probationEndDate', 'DATE NULL');
  await addColSafe('employees', 'confirmationStatus', "VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'confirmed'");
  await addColSafe('employees', 'confirmedAt', 'DATE NULL');
  await addColSafe('employees', 'sourceCandidateId', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');

  console.log('Ensuring new recruitment tables exist...');

  // job_applications
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`job_applications\` (
      \`id\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`companyId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`candidateId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`jobOpeningId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`stage\` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'new',
      \`shortlistedAt\` DATETIME(3) NULL,
      \`shortlistedById\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
      \`callStatus\` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
      \`calledAt\` DATETIME(3) NULL,
      \`calledById\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
      \`callNotes\` TEXT COLLATE utf8mb4_unicode_ci NULL,
      \`rejectionReason\` TEXT COLLATE utf8mb4_unicode_ci NULL,
      \`matchScore\` DOUBLE NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`job_applications_candidateId_jobOpeningId_key\` (\`candidateId\`, \`jobOpeningId\`),
      KEY \`job_applications_companyId_idx\` (\`companyId\`),
      KEY \`job_applications_companyId_jobOpeningId_stage_idx\` (\`companyId\`, \`jobOpeningId\`, \`stage\`),
      CONSTRAINT \`job_applications_companyId_fkey\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`job_applications_candidateId_fkey\` FOREIGN KEY (\`candidateId\`) REFERENCES \`candidates\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`job_applications_jobOpeningId_fkey\` FOREIGN KEY (\`jobOpeningId\`) REFERENCES \`job_openings\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // candidate_activities
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`candidate_activities\` (
      \`id\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`companyId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`candidateId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`applicationId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
      \`type\` VARCHAR(40) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`fromStage\` VARCHAR(30) COLLATE utf8mb4_unicode_ci NULL,
      \`toStage\` VARCHAR(30) COLLATE utf8mb4_unicode_ci NULL,
      \`note\` TEXT COLLATE utf8mb4_unicode_ci NULL,
      \`performedById\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      KEY \`candidate_activities_companyId_idx\` (\`companyId\`),
      KEY \`candidate_activities_candidateId_idx\` (\`candidateId\`),
      KEY \`candidate_activities_applicationId_idx\` (\`applicationId\`),
      CONSTRAINT \`candidate_activities_companyId_fkey\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`candidate_activities_candidateId_fkey\` FOREIGN KEY (\`candidateId\`) REFERENCES \`candidates\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`candidate_activities_applicationId_fkey\` FOREIGN KEY (\`applicationId\`) REFERENCES \`job_applications\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // interviews
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`interviews\` (
      \`id\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`companyId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`applicationId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`round\` INT NOT NULL DEFAULT 1,
      \`roundName\` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
      \`scheduledAt\` DATETIME(3) NOT NULL,
      \`durationMinutes\` INT NOT NULL DEFAULT 45,
      \`mode\` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`location\` VARCHAR(255) COLLATE utf8mb4_unicode_ci NULL,
      \`meetingLink\` VARCHAR(500) COLLATE utf8mb4_unicode_ci NULL,
      \`status\` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'scheduled',
      \`notes\` TEXT COLLATE utf8mb4_unicode_ci NULL,
      \`createdById\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      KEY \`interviews_companyId_idx\` (\`companyId\`),
      KEY \`interviews_applicationId_idx\` (\`applicationId\`),
      CONSTRAINT \`interviews_companyId_fkey\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`interviews_applicationId_fkey\` FOREIGN KEY (\`applicationId\`) REFERENCES \`job_applications\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // interview_panelists
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`interview_panelists\` (
      \`id\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`companyId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`interviewId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`employeeId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`interview_panelists_interviewId_employeeId_key\` (\`interviewId\`, \`employeeId\`),
      KEY \`interview_panelists_companyId_idx\` (\`companyId\`),
      KEY \`interview_panelists_employeeId_idx\` (\`employeeId\`),
      CONSTRAINT \`interview_panelists_companyId_fkey\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`interview_panelists_interviewId_fkey\` FOREIGN KEY (\`interviewId\`) REFERENCES \`interviews\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`interview_panelists_employeeId_fkey\` FOREIGN KEY (\`employeeId\`) REFERENCES \`employees\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // interview_feedbacks
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`interview_feedbacks\` (
      \`id\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`companyId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`interviewId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`interviewerEmployeeId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`rating\` INT NOT NULL,
      \`recommendation\` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`strengths\` TEXT COLLATE utf8mb4_unicode_ci NULL,
      \`concerns\` TEXT COLLATE utf8mb4_unicode_ci NULL,
      \`comments\` TEXT COLLATE utf8mb4_unicode_ci NULL,
      \`submittedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`interview_feedbacks_interviewId_interviewerEmployeeId_key\` (\`interviewId\`, \`interviewerEmployeeId\`),
      KEY \`interview_feedbacks_companyId_idx\` (\`companyId\`),
      KEY \`interview_feedbacks_interviewerEmployeeId_idx\` (\`interviewerEmployeeId\`),
      CONSTRAINT \`interview_feedbacks_companyId_fkey\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`interview_feedbacks_interviewId_fkey\` FOREIGN KEY (\`interviewId\`) REFERENCES \`interviews\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`interview_feedbacks_interviewerEmployeeId_fkey\` FOREIGN KEY (\`interviewerEmployeeId\`) REFERENCES \`employees\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // generated_letters
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`generated_letters\` (
      \`id\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`companyId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`letterType\` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`refNo\` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`applicationId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
      \`employeeId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
      \`payload\` JSON NOT NULL,
      \`fileUrl\` TEXT COLLATE utf8mb4_unicode_ci NOT NULL,
      \`fileName\` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`version\` INT NOT NULL DEFAULT 1,
      \`generatedById\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      KEY \`generated_letters_companyId_idx\` (\`companyId\`),
      KEY \`generated_letters_applicationId_idx\` (\`applicationId\`),
      KEY \`generated_letters_employeeId_idx\` (\`employeeId\`),
      KEY \`generated_letters_letterType_idx\` (\`letterType\`),
      CONSTRAINT \`generated_letters_companyId_fkey\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT \`generated_letters_applicationId_fkey\` FOREIGN KEY (\`applicationId\`) REFERENCES \`job_applications\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT \`generated_letters_employeeId_fkey\` FOREIGN KEY (\`employeeId\`) REFERENCES \`employees\` (\`id\`) ON DELETE SET NULL ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  // letter_sequences
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS \`letter_sequences\` (
      \`id\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`companyId\` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`letterType\` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
      \`lastNumber\` INT NOT NULL DEFAULT 0,
      \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`letter_sequences_companyId_letterType_key\` (\`companyId\`, \`letterType\`),
      CONSTRAINT \`letter_sequences_companyId_fkey\` FOREIGN KEY (\`companyId\`) REFERENCES \`companies\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  console.log('Recruitment v2 patch successfully applied to local MySQL DB!');
  await prisma.$disconnect();
}

main().catch(err => {
  console.error('Error applying patch:', err);
  process.exit(1);
});
