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
    const missingData = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/missing_182_employees.json'), 'utf8'));
    const codes = missingData.map((e) => e.code);
    const employees = await prisma.employee.findMany({
        where: { employeeCode: { in: codes } },
        include: {
            user: true,
            leaveBalances: true,
        },
        orderBy: { createdAt: 'asc' },
    });
    console.log(`Fetched ${employees.length} employees from DB for export.`);
    let sql = '-- =========================================================================\n';
    sql += '-- CMK HRMS: Production Incremental Migration - 182 Genuine Employees\n';
    sql += '-- Target: Hostinger MySQL Database (api.cmkhr.com / cmk_hrms)\n';
    sql += '-- Safe to run in phpMyAdmin - Uses INSERT IGNORE\n';
    sql += '-- Total Records: 182 Users, 182 Employees, 182 Leave Balances\n';
    sql += '-- Password for all newly provisioned accounts: Employee@2026\n';
    sql += '-- =========================================================================\n\n';
    sql += '/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;\n';
    sql += '/*!40101 SET NAMES utf8mb4 */;\n';
    sql += '/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;\n\n';
    // 1. Users
    sql += '-- ---------------------------------------------------------\n';
    sql += '-- 1. Ingest 182 Users (Password: Employee@2026)\n';
    sql += '-- ---------------------------------------------------------\n';
    sql += 'INSERT IGNORE INTO `users` (`id`, `companyId`, `roleId`, `name`, `email`, `password`, `phone`, `avatar`, `status`, `lastLoginAt`, `createdAt`, `updatedAt`) VALUES\n';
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
    sql += userRows.join(',\n') + ';\n\n';
    // 2. Employees
    sql += '-- ---------------------------------------------------------\n';
    sql += '-- 2. Ingest 182 Employees\n';
    sql += '-- ---------------------------------------------------------\n';
    sql += 'INSERT IGNORE INTO `employees` (`id`, `companyId`, `userId`, `employeeCode`, `departmentId`, `department`, `designationId`, `designation`, `branchId`, `branch`, `workingSite`, `workingSiteId`, `reportingManagerId`, `reportingManagerName`, `joiningDate`, `phone`, `shift`, `status`, `createdAt`, `updatedAt`) VALUES\n';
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
    sql += empRows.join(',\n') + ';\n\n';
    // 3. Leave Balances
    sql += '-- ---------------------------------------------------------\n';
    sql += '-- 3. Ingest 182 Leave Balances (2026)\n';
    sql += '-- ---------------------------------------------------------\n';
    sql += 'INSERT IGNORE INTO `leave_balances` (`id`, `companyId`, `employeeId`, `type`, `name`, `allocated`, `used`, `pending`, `remaining`, `monthlyAccrual`, `year`, `createdAt`, `updatedAt`) VALUES\n';
    const leaveRows = [];
    for (const e of employees) {
        for (const lb of e.leaveBalances) {
            leaveRows.push('(' +
                [
                    escapeSql(lb.id),
                    escapeSql(lb.companyId),
                    escapeSql(lb.employeeId),
                    escapeSql(lb.type),
                    escapeSql(lb.name),
                    lb.allocated,
                    lb.used,
                    lb.pending,
                    lb.remaining,
                    lb.monthlyAccrual,
                    lb.year,
                    escapeSql(lb.createdAt),
                    escapeSql(lb.updatedAt),
                ].join(', ') +
                ')');
        }
    }
    sql += leaveRows.join(',\n') + ';\n\n';
    // 4. Update Department Headcounts
    sql += '-- ---------------------------------------------------------\n';
    sql += '-- 4. Synchronize Department Headcounts\n';
    sql += '-- ---------------------------------------------------------\n';
    sql += 'UPDATE `departments` d SET d.membersCount = (SELECT COUNT(*) FROM `employees` e WHERE e.departmentId = d.id);\n\n';
    sql += '/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;\n';
    const outPath = path.resolve(__dirname, '../../../add_missing_182_employees.sql');
    fs.writeFileSync(outPath, sql);
    console.log(`✅ Saved clean SQL migration to ${outPath}`);
}
main()
    .catch((e) => console.error(e))
    .finally(() => prisma.$disconnect());
