import { PrismaClient } from '../backend/node_modules/.prisma/client';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function run() {
  console.log('Connecting to database...');

  const employeePasswordHash = await bcrypt.hash('Employee@2026', 10);
  const superAdminPasswordHash = await bcrypt.hash('SuperAdmin@2026', 10);
  const hrManagerPasswordHash = await bcrypt.hash('HRManager@2026', 10);

  const users = await prisma.user.findMany({
    include: {
      employee: true,
      role: true,
    },
  });

  console.log(`Found ${users.length} users in database.`);

  const updatedUsers: Array<{
    code: string;
    name: string;
    oldEmail: string;
    newEmail: string;
    role: string;
    dept: string;
    designation: string;
    passwordUsed: string;
  }> = [];

  for (const u of users) {
    const code = u.employee?.employeeCode || 'DIR-111';
    const oldEmail = u.email;

    // Determine target email
    const isPlaceholder = !oldEmail || /^emp\d+@cmkindia\.com$/i.test(oldEmail);
    const newEmail = isPlaceholder ? `${code.toLowerCase()}@cmk.com` : oldEmail;

    // Determine target password
    let targetPasswordHash = employeePasswordHash;
    let passwordUsed = 'Employee@2026';

    if (u.role.name === 'super_admin') {
      targetPasswordHash = superAdminPasswordHash;
      passwordUsed = 'SuperAdmin@2026';
    } else if (u.role.name === 'hr_manager') {
      targetPasswordHash = hrManagerPasswordHash;
      passwordUsed = 'HRManager@2026';
    } else {
      targetPasswordHash = employeePasswordHash;
      passwordUsed = 'Employee@2026';
    }

    await prisma.user.update({
      where: { id: u.id },
      data: {
        email: newEmail,
        password: targetPasswordHash,
        status: 'active',
      },
    });

    updatedUsers.push({
      code,
      name: u.name,
      oldEmail,
      newEmail,
      role: u.role.name,
      dept: u.employee?.department || 'Executive',
      designation: u.employee?.designation || u.role.displayName,
      passwordUsed,
    });
  }

  console.log(`Successfully updated ${updatedUsers.length} users in MySQL database.`);

  // Update src/data/masterEmployees.ts
  const masterFilePath = path.join(process.cwd(), 'src/data/masterEmployees.ts');
  const masterContent = fs.readFileSync(masterFilePath, 'utf8');
  const match = masterContent.match(/export const MASTER_EMPLOYEES[^=]*=\s*(\[[\s\S]*?\]);/);
  if (match) {
    const masterList = JSON.parse(match[1]);
    const updatedMasterList = masterList.map((emp: any) => {
      const code = emp.employee_code;
      const isPlaceholder = !emp.email || /^emp\d+@cmkindia\.com$/i.test(emp.email);
      const newEmail = isPlaceholder ? `${code.toLowerCase()}@cmk.com` : emp.email;
      return {
        ...emp,
        email: newEmail,
      };
    });

    const newMasterContent = `import { BackendEmployee } from '../services/api';\n\nexport const MASTER_EMPLOYEES: BackendEmployee[] = ${JSON.stringify(
      updatedMasterList,
      null,
      2
    )};\n`;

    fs.writeFileSync(masterFilePath, newMasterContent, 'utf8');
    console.log('Successfully updated src/data/masterEmployees.ts.');
  }

  // Generate complete table data for password.md
  // Sort by Employee Code (numerically when possible)
  updatedUsers.sort((a, b) => {
    const numA = parseInt(a.code, 10);
    const numB = parseInt(b.code, 10);
    if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
    return a.code.localeCompare(b.code);
  });

  return updatedUsers;
}

run()
  .then((users) => {
    console.log('Migration complete. First 5:', users.slice(0, 5));
    process.exit(0);
  })
  .catch((err) => {
    console.error('Error during sync:', err);
    process.exit(1);
  });
