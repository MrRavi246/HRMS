import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { prisma } from '../config/prisma.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Standard password hash for "Employee@2026"
const DEFAULT_PASSWORD_HASH = '$2b$10$lHBQAFB3IGQTLwaj.xOgUOaKJVtmgo6cJI.p.buUgozITrlO3EA3G';
const deptMap = {
    'ACCOUNT': 'dept-acc',
    'DISPATCH': 'dept-disp',
    'HR _ADMIN': 'dept-hr',
    'IT': 'dept-it',
    'MANAGEMENT': 'dept-mgmt',
    'NPD': 'dept-npd',
    'PRODUCTION': 'dept-prod',
    'PURCHASE': 'dept-purch',
    'QC_QA': 'dept-qcqa',
    'SALES_MARKETING': 'dept-sales',
    'STORE': 'dept-store',
};
const reportingManagerMap = {
    'ACCOUNT': 'Raviraj Mandaliya',
    'DISPATCH': 'Rathod Aavesh Sazidbhai',
    'HR _ADMIN': 'Riddhi Yogesh Puranik',
    'IT': 'IT Systems Admin',
    'MANAGEMENT': 'Ghanshyambhai Chovatiya',
    'NPD': 'Haresh Viradiya',
    'PRODUCTION': 'Malaviya Nitinkumar Vishnubhai',
    'PURCHASE': 'Deshani Nikunj Ashokbhai',
    'QC_QA': 'Jayeshkumar Premajibhai Chaudhari',
    'SALES_MARKETING': 'Daxini Charmi Bharatbhai',
    'STORE': 'Babariya Vipul Babubhai',
};
async function main() {
    console.log('🚀 Starting ingestion of 182 missing employees into CMK HRMS database...');
    const dataPath = path.resolve(__dirname, '../data/missing_182_employees.json');
    if (!fs.existsSync(dataPath)) {
        throw new Error(`Data file not found at ${dataPath}`);
    }
    const rawData = fs.readFileSync(dataPath, 'utf-8');
    const employees = JSON.parse(rawData);
    console.log(`📋 Loaded ${employees.length} employee records from ${dataPath}.`);
    const company = await prisma.company.findFirst({
        where: { id: 'comp-cmk-01' },
    });
    if (!company) {
        throw new Error('Target company comp-cmk-01 not found in database!');
    }
    let addedCount = 0;
    let skippedCount = 0;
    for (const emp of employees) {
        // 1. Check if employee already exists by code or email
        const existingEmp = await prisma.employee.findUnique({
            where: { employeeCode: emp.code },
        });
        const existingUser = await prisma.user.findUnique({
            where: { email: emp.email },
        });
        if (existingEmp || existingUser) {
            console.log(`⚠️ Skipping employee ${emp.code} (${emp.name}) - already exists.`);
            skippedCount++;
            continue;
        }
        const avatarUrl = emp.gender === 'Female'
            ? 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
            : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
        const deptId = deptMap[emp.department] || null;
        const reportingManager = reportingManagerMap[emp.department] || 'Ghanshyambhai Chovatiya';
        // 2. Create User
        const user = await prisma.user.create({
            data: {
                companyId: company.id,
                roleId: emp.role_id,
                name: emp.name,
                email: emp.email,
                password: DEFAULT_PASSWORD_HASH,
                phone: emp.phone,
                status: 'active',
                avatar: avatarUrl,
            },
        });
        // 3. Create Employee
        const createdEmp = await prisma.employee.create({
            data: {
                companyId: company.id,
                userId: user.id,
                employeeCode: emp.code,
                departmentId: deptId,
                department: emp.department,
                designation: emp.designation,
                branch: emp.branch,
                workingSite: 'Office',
                reportingManagerName: reportingManager,
                joiningDate: new Date(emp.joiningDate),
                phone: emp.phone,
                shift: 'General Shift (09:30 AM - 06:30 PM)',
                status: 'active',
            },
        });
        // 4. Create LeaveBalance (2026)
        await prisma.leaveBalance.create({
            data: {
                companyId: company.id,
                employeeId: createdEmp.id,
                type: 'LEAVE',
                name: 'Monthly Accrued Leave (1.5 Days/Mo)',
                allocated: 18,
                monthlyAccrual: 1.5,
                used: 0,
                pending: 0,
                remaining: 18,
                year: 2026,
            },
        });
        // 5. Increment department members count
        if (deptId) {
            await prisma.department.update({
                where: { id: deptId },
                data: { membersCount: { increment: 1 } },
            });
        }
        addedCount++;
        if (addedCount % 25 === 0 || addedCount === employees.length) {
            console.log(`✅ Ingested ${addedCount}/${employees.length} employees...`);
        }
    }
    console.log(`\n🎉 Ingestion finished! Added: ${addedCount}, Skipped: ${skippedCount}`);
    const totalEmployees = await prisma.employee.count();
    const totalUsers = await prisma.user.count();
    console.log(`📊 Current Database Totals: Employees=${totalEmployees}, Users=${totalUsers}`);
}
main()
    .catch((err) => {
    console.error('❌ Error during employee ingestion:', err);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
