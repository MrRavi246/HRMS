import { prisma } from '../config/prisma.js';

async function main() {
  const cols: any = await prisma.$queryRawUnsafe('SHOW COLUMNS FROM employee_masters LIKE "marriageDate"');
  console.log('Current column in local DB:', cols);
  if (!cols || cols.length === 0) {
    console.log('Adding marriageDate to local dev DB...');
    await prisma.$queryRawUnsafe('ALTER TABLE employee_masters ADD COLUMN marriageDate DATE NULL');
    console.log('marriageDate column added to local dev DB successfully.');
  } else {
    console.log('marriageDate column already exists in local DB.');
  }
}

main()
  .catch((e) => {
    console.error('Error applying column to local DB:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
