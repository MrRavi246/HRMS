import fs from 'fs';
import path from 'path';
import { prisma } from '../config/prisma.js';

async function restore() {
  const backupDir = fs.existsSync(path.join(process.cwd(), 'backups'))
    ? path.join(process.cwd(), 'backups')
    : path.join(process.cwd(), 'backend', 'backups');

  const backupFiles = fs.readdirSync(backupDir)
    .filter(f => f.endsWith('.json'))
    .sort()
    .reverse();

  if (backupFiles.length === 0) {
    console.error('No backup files found!');
    process.exit(1);
  }

  const latestBackupPath = path.join(backupDir, backupFiles[0]);
  console.log(`Loading backup from: ${latestBackupPath}`);
  const data = JSON.parse(fs.readFileSync(latestBackupPath, 'utf8'));

  console.log(`Restoring ${data.payslips.length} payslips from snapshot...`);
  let count = 0;
  for (const p of data.payslips) {
    await prisma.payslip.update({
      where: { id: p.id },
      data: {
        totalDeductions: p.totalDeductions,
        netSalary: p.netSalary,
      },
    });
    count++;
  }
  console.log(`✓ Successfully restored ${count} payslips to original state!`);
  await prisma.$disconnect();
}

restore().catch((err) => {
  console.error('Restore failed:', err);
  process.exit(1);
});
