import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { prisma } from '../config/prisma.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
function escapeSql(val) {
    if (val === null || val === undefined)
        return 'NULL';
    if (typeof val === 'number')
        return String(val);
    if (typeof val === 'boolean')
        return val ? '1' : '0';
    if (val instanceof Date) {
        return "'" + val.toISOString().slice(0, 19).replace('T', ' ') + ".000'";
    }
    return ("'" +
        String(val)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/\n/g, '\\n')
            .replace(/\r/g, '\\r') +
        "'");
}
async function main() {
    console.log('📦 Generating cmk_employees_and_ctc_structure.sql...');
    const employees = await prisma.employee.findMany({
        include: {
            user: true,
            salaryStructure: true,
        },
        orderBy: { employeeCode: 'asc' },
    });
    console.log(`📋 Found ${employees.length} employees with users and salary structures.`);
    let sql = '-- ====================================================================================\n';
    sql += '-- CMK HRMS: Complete Workforce Directory & CTC Salary Structures (All 290 Employees)\n';
    sql += '-- Database: cmk_hrms (Hostinger MySQL / Production Ready)\n';
    sql += '-- Generated At: ' + new Date().toISOString() + '\n';
    sql += '-- Total Records: 290 Users, 290 Employees, 290 Salary Structures\n';
    sql += '-- Authentication: Login via Corporate Email OR numeric Employee Code\n';
    sql += '-- Default Password: Employee@2026 (Super Admin: SuperAdmin@2026)\n';
    sql += '-- ====================================================================================\n\n';
    sql += '/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;\n';
    sql += '/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;\n';
    sql += '/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;\n';
    sql += '/*!40101 SET NAMES utf8mb4 */;\n';
    sql += '/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;\n';
    sql += '/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;\n';
    sql += '/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE=\'NO_AUTO_VALUE_ON_ZERO\' */;\n\n';
    // DDL Section
    sql += '-- ====================================================================================\n';
    sql += '-- TABLE SCHEMAS (CREATE TABLE IF NOT EXISTS)\n';
    sql += '-- ====================================================================================\n\n';
    sql += `CREATE TABLE IF NOT EXISTS \`users\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`roleId\` int NOT NULL,
  \`name\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`email\` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`password\` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`phone\` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`avatar\` text COLLATE utf8mb4_unicode_ci,
  \`status\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  \`lastLoginAt\` datetime(3) DEFAULT NULL,
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`users_email_key\` (\`email\`),
  KEY \`users_companyId_idx\` (\`companyId\`),
  KEY \`users_roleId_idx\` (\`roleId\`),
  KEY \`users_email_idx\` (\`email\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += `CREATE TABLE IF NOT EXISTS \`employees\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`userId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`employeeCode\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`departmentId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`department\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`designationId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`designation\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`branchId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`branch\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Bengaluru Tech Park (HQ)',
  \`workingSite\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Office',
  \`workingSiteId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`reportingManagerId\` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`reportingManagerName\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`joiningDate\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`phone\` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`shift\` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'General Shift (09:30 AM - 06:30 PM)',
  \`status\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`employees_userId_key\` (\`userId\`),
  UNIQUE KEY \`employees_employeeCode_key\` (\`employeeCode\`),
  KEY \`employees_companyId_idx\` (\`companyId\`),
  KEY \`employees_department_idx\` (\`department\`),
  KEY \`employees_status_idx\` (\`status\`),
  KEY \`employees_companyId_status_idx\` (\`companyId\`,\`status\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    sql += `CREATE TABLE IF NOT EXISTS \`salary_structures\` (
  \`id\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`companyId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`employeeId\` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  \`ctc\` double NOT NULL DEFAULT '0',
  \`grossSalary\` double NOT NULL DEFAULT '0',
  \`basicSalary\` double NOT NULL DEFAULT '0',
  \`hra\` double NOT NULL DEFAULT '0',
  \`conveyance\` double NOT NULL DEFAULT '0',
  \`specialAllowance\` double NOT NULL DEFAULT '0',
  \`pfApplicable\` tinyint(1) NOT NULL DEFAULT '1',
  \`pfType\` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'percentage',
  \`pfValue\` double NOT NULL DEFAULT '12',
  \`esicApplicable\` tinyint(1) NOT NULL DEFAULT '0',
  \`ptApplicable\` tinyint(1) NOT NULL DEFAULT '1',
  \`tdsMonthly\` double NOT NULL DEFAULT '0',
  \`diwaliBonusApplicable\` tinyint(1) NOT NULL DEFAULT '1',
  \`diwaliBonusType\` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'percentage',
  \`diwaliBonusValue\` double NOT NULL DEFAULT '8.33',
  \`diwaliBonusMonthlyDeduction\` double NOT NULL DEFAULT '0',
  \`bankName\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`accountNumber\` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`ifscCode\` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` datetime(3) NOT NULL,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`salary_structures_employeeId_key\` (\`employeeId\`),
  KEY \`salary_structures_companyId_idx\` (\`companyId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n`;
    // 1. Users Data
    sql += '-- ====================================================================================\n';
    sql += '-- 1. USERS DATA (290 Accounts)\n';
    sql += '-- ====================================================================================\n';
    sql += 'INSERT INTO `users` (`id`, `companyId`, `roleId`, `name`, `email`, `password`, `phone`, `avatar`, `status`, `lastLoginAt`, `createdAt`, `updatedAt`) VALUES\n';
    const userRows = employees.map((e) => {
        const u = e.user;
        return ('(' +
            [
                escapeSql(u.id),
                escapeSql(u.companyId),
                u.roleId,
                escapeSql(u.name),
                escapeSql(u.email),
                escapeSql(u.password),
                escapeSql(u.phone),
                escapeSql(u.avatar),
                escapeSql(u.status),
                escapeSql(u.lastLoginAt),
                escapeSql(u.createdAt),
                escapeSql(u.updatedAt),
            ].join(', ') +
            ')');
    });
    sql += userRows.join(',\n');
    sql += '\nON DUPLICATE KEY UPDATE `name`=VALUES(`name`), `email`=VALUES(`email`), `phone`=VALUES(`phone`), `roleId`=VALUES(`roleId`), `status`=VALUES(`status`);\n\n';
    // 2. Employees Data
    sql += '-- ====================================================================================\n';
    sql += '-- 2. EMPLOYEES DATA (290 Personnel Records)\n';
    sql += '-- ====================================================================================\n';
    sql += 'INSERT INTO `employees` (`id`, `companyId`, `userId`, `employeeCode`, `departmentId`, `department`, `designationId`, `designation`, `branchId`, `branch`, `workingSite`, `workingSiteId`, `reportingManagerId`, `reportingManagerName`, `joiningDate`, `phone`, `shift`, `status`, `createdAt`, `updatedAt`) VALUES\n';
    const empRows = employees.map((e) => {
        return ('(' +
            [
                escapeSql(e.id),
                escapeSql(e.companyId),
                escapeSql(e.userId),
                escapeSql(e.employeeCode),
                escapeSql(e.departmentId),
                escapeSql(e.department),
                escapeSql(e.designationId),
                escapeSql(e.designation),
                escapeSql(e.branchId),
                escapeSql(e.branch),
                escapeSql(e.workingSite),
                escapeSql(e.workingSiteId),
                escapeSql(e.reportingManagerId),
                escapeSql(e.reportingManagerName),
                escapeSql(e.joiningDate),
                escapeSql(e.phone),
                escapeSql(e.shift),
                escapeSql(e.status),
                escapeSql(e.createdAt),
                escapeSql(e.updatedAt),
            ].join(', ') +
            ')');
    });
    sql += empRows.join(',\n');
    sql += '\nON DUPLICATE KEY UPDATE `department`=VALUES(`department`), `designation`=VALUES(`designation`), `branch`=VALUES(`branch`), `phone`=VALUES(`phone`), `reportingManagerName`=VALUES(`reportingManagerName`);\n\n';
    // 3. Salary Structures Data
    sql += '-- ====================================================================================\n';
    sql += '-- 3. SALARY STRUCTURES & CTC DATA (290 Records)\n';
    sql += '-- ====================================================================================\n';
    sql += 'INSERT INTO `salary_structures` (`id`, `companyId`, `employeeId`, `ctc`, `grossSalary`, `basicSalary`, `hra`, `conveyance`, `specialAllowance`, `pfApplicable`, `pfType`, `pfValue`, `esicApplicable`, `ptApplicable`, `tdsMonthly`, `diwaliBonusApplicable`, `diwaliBonusType`, `diwaliBonusValue`, `diwaliBonusMonthlyDeduction`, `bankName`, `accountNumber`, `ifscCode`, `createdAt`, `updatedAt`) VALUES\n';
    const salaryRows = employees
        .filter((e) => e.salaryStructure)
        .map((e) => {
        const s = e.salaryStructure;
        return ('(' +
            [
                escapeSql(s.id),
                escapeSql(s.companyId),
                escapeSql(s.employeeId),
                s.ctc,
                s.grossSalary,
                s.basicSalary,
                s.hra,
                s.conveyance,
                s.specialAllowance,
                s.pfApplicable,
                escapeSql(s.pfType),
                s.pfValue,
                s.esicApplicable,
                s.ptApplicable,
                s.tdsMonthly,
                s.diwaliBonusApplicable,
                escapeSql(s.diwaliBonusType),
                s.diwaliBonusValue,
                s.diwaliBonusMonthlyDeduction,
                escapeSql(s.bankName),
                escapeSql(s.accountNumber),
                escapeSql(s.ifscCode),
                escapeSql(s.createdAt),
                escapeSql(s.updatedAt),
            ].join(', ') +
            ')');
    });
    sql += salaryRows.join(',\n');
    sql += '\nON DUPLICATE KEY UPDATE `ctc`=VALUES(`ctc`), `grossSalary`=VALUES(`grossSalary`), `basicSalary`=VALUES(`basicSalary`), `hra`=VALUES(`hra`), `specialAllowance`=VALUES(`specialAllowance`), `pfValue`=VALUES(`pfValue`), `diwaliBonusMonthlyDeduction`=VALUES(`diwaliBonusMonthlyDeduction`), `bankName`=VALUES(`bankName`);\n\n';
    // 4. Synchronization query
    sql += '-- ====================================================================================\n';
    sql += '-- 4. SYNCHRONIZE DEPARTMENT HEADCOUNTS\n';
    sql += '-- ====================================================================================\n';
    sql += 'UPDATE `departments` d SET d.membersCount = (SELECT COUNT(*) FROM `employees` e WHERE e.departmentId = d.id);\n\n';
    sql += '/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;\n';
    sql += '/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;\n';
    sql += '/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;\n';
    sql += '/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;\n';
    sql += '/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;\n';
    sql += '/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;\n';
    const outPath = path.resolve(__dirname, '../../../cmk_employees_and_ctc_structure.sql');
    fs.writeFileSync(outPath, sql);
    console.log(`✅ Successfully generated ${outPath} with ${employees.length} employees and ${salaryRows.length} salary structures.`);
}
main()
    .catch((e) => console.error('Error generating SQL:', e))
    .finally(() => prisma.$disconnect());
