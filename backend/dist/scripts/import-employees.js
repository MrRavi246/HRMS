import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
async function run() {
    console.log('🚀 Starting Employee Master Data Import & Dummy Account Purge...');
    // 1. Read parsed employee master JSON
    const dataPath = path.resolve(__dirname, '../data/employees.json');
    if (!fs.existsSync(dataPath)) {
        throw new Error(`Data file not found at ${dataPath}`);
    }
    const rawData = fs.readFileSync(dataPath, 'utf-8');
    const employeesList = JSON.parse(rawData);
    console.log(`📋 Loaded ${employeesList.length} genuine employee records from master data.`);
    // 2. Ensure Company exists
    const company = await prisma.company.upsert({
        where: { slug: 'cmk-enterprise' },
        update: {
            name: 'CMK Enterprise HQ',
            domain: 'cmkindia.com',
            status: 'active',
        },
        create: {
            id: 'comp-cmk-01',
            name: 'CMK Enterprise HQ',
            slug: 'cmk-enterprise',
            domain: 'cmkindia.com',
            status: 'active',
        },
    });
    console.log(`🏢 Company verified: ${company.name} (${company.id})`);
    // 3. Ensure Roles exist
    const roles = [
        { id: 1, name: 'super_admin', displayName: 'Super Admin', description: 'Enterprise Director, system administration and full access' },
        { id: 2, name: 'hr_manager', displayName: 'HR Manager', description: 'People operations, recruitment, and workforce administration' },
        { id: 3, name: 'department_manager', displayName: 'Department Manager', description: 'Department approvals, team coordination, and operations head' },
        { id: 4, name: 'employee', displayName: 'Employee ESS', description: 'Self-service employee portal, leaves, and attendance' },
    ];
    for (const r of roles) {
        await prisma.role.upsert({
            where: { id: r.id },
            update: { displayName: r.displayName, description: r.description },
            create: r,
        });
    }
    console.log('🛡️ Roles verified (super_admin, hr_manager, department_manager, employee)');
    // 4. Remove previous dummy accounts and their dependent records
    console.log('🧹 Purging dummy accounts and previous mock records...');
    // Clean all previous dependent tables safely
    await prisma.attendance.deleteMany({ where: { companyId: company.id } });
    await prisma.leaveRequest.deleteMany({ where: { companyId: company.id } });
    await prisma.leaveBalance.deleteMany({ where: { companyId: company.id } });
    await prisma.payslip.deleteMany({ where: { companyId: company.id } });
    await prisma.expenseClaim.deleteMany({ where: { companyId: company.id } });
    await prisma.asset.deleteMany({ where: { companyId: company.id } });
    await prisma.subtask.deleteMany({});
    await prisma.task.deleteMany({ where: { companyId: company.id } });
    await prisma.candidate.deleteMany({ where: { companyId: company.id } });
    await prisma.jobOpening.deleteMany({ where: { companyId: company.id } });
    await prisma.auditLog.deleteMany({ where: { companyId: company.id } });
    // Delete previous employees and users
    await prisma.employee.deleteMany({ where: { companyId: company.id } });
    await prisma.user.deleteMany({ where: { companyId: company.id } });
    await prisma.department.deleteMany({ where: { companyId: company.id } });
    console.log('✅ Previous dummy records purged cleanly.');
    // 5. Create 11 Company Departments
    const departmentDefinitions = [
        { id: 'dept-prod', name: 'PRODUCTION', code: 'PROD', hodName: 'Malaviya Nitinkumar Vishnubhai', hodDesignation: 'OPERATION HEAD', membersCount: 52, budget: '₹1.80 Cr / Q3' },
        { id: 'dept-sales', name: 'SALES_MARKETING', code: 'SALES', hodName: 'Daxini Charmi Bharatbhai', hodDesignation: 'MANAGER', membersCount: 25, budget: '₹95.0 Lakhs / Q3' },
        { id: 'dept-disp', name: 'DISPATCH', code: 'DISPATCH', hodName: 'Rathod Aavesh Sazidbhai', hodDesignation: 'MANAGER', membersCount: 9, budget: '₹35.0 Lakhs / Q3' },
        { id: 'dept-acc', name: 'ACCOUNT', code: 'ACCOUNT', hodName: 'Raviraj Mandaliya', hodDesignation: 'MANAGER', membersCount: 4, budget: '₹30.0 Lakhs / Q3' },
        { id: 'dept-mgmt', name: 'MANAGEMENT', code: 'MGMT', hodName: 'Ghanshyambhai Chovatiya', hodDesignation: 'DIRECTOR', membersCount: 4, budget: '₹60.0 Lakhs / Q3' },
        { id: 'dept-qcqa', name: 'QC_QA', code: 'QCQA', hodName: 'Jayeshkumar Premajibhai Chaudhari', hodDesignation: 'MANAGER', membersCount: 3, budget: '₹25.0 Lakhs / Q3' },
        { id: 'dept-hr', name: 'HR _ADMIN', code: 'HRADMIN', hodName: 'Riddhi Yogesh Puranik', hodDesignation: 'HR EXECUTIVE', membersCount: 3, budget: '₹22.0 Lakhs / Q3' },
        { id: 'dept-purch', name: 'PURCHASE', code: 'PURCH', hodName: 'Deshani Nikunj Ashokbhai', hodDesignation: 'MANAGER', membersCount: 2, budget: '₹40.0 Lakhs / Q3' },
        { id: 'dept-store', name: 'STORE', code: 'STORE', hodName: 'Babariya Vipul Babubhai', hodDesignation: 'MANAGER', membersCount: 2, budget: '₹18.0 Lakhs / Q3' },
        { id: 'dept-npd', name: 'NPD', code: 'NPD', hodName: 'Haresh Viradiya', hodDesignation: 'MANAGER', membersCount: 1, budget: '₹15.0 Lakhs / Q3' },
        { id: 'dept-it', name: 'IT', code: 'IT', hodName: 'IT Systems Admin', hodDesignation: 'IT EXECUTIVE', membersCount: 1, budget: '₹12.0 Lakhs / Q3' },
    ];
    const deptMap = {};
    for (const d of departmentDefinitions) {
        const dept = await prisma.department.create({
            data: {
                id: d.id,
                companyId: company.id,
                name: d.name,
                code: d.code,
                hodName: d.hodName,
                hodDesignation: d.hodDesignation,
                membersCount: d.membersCount,
                budget: d.budget,
                status: 'active',
            },
        });
        deptMap[d.name] = dept.id;
    }
    console.log(`🏢 Created ${departmentDefinitions.length} enterprise departments.`);
    // 6. Hash standard default password
    const defaultPassword = await bcrypt.hash('Admin@123456', 10);
    // 7. Seed primary Super Admin Account (admin@cmkindia.com)
    const masterAdminUser = await prisma.user.create({
        data: {
            id: 'usr-admin-master',
            companyId: company.id,
            roleId: 1, // super_admin
            name: 'Ghanshyambhai Chovatiya',
            email: 'admin@cmkindia.com',
            password: defaultPassword,
            phone: '+91 98765 43210',
            status: 'active',
            avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        },
    });
    await prisma.employee.create({
        data: {
            id: 'emp-admin-master',
            companyId: company.id,
            userId: masterAdminUser.id,
            employeeCode: 'DIR-111',
            departmentId: deptMap['MANAGEMENT'],
            department: 'MANAGEMENT',
            designation: 'Director & Super Administrator',
            branch: 'Head Office',
            reportingManagerName: 'Board of Directors',
            joiningDate: new Date('2020-01-01'),
            phone: '+91 98765 43210',
            shift: 'General Shift (09:30 AM - 06:30 PM)',
            status: 'active',
        },
    });
    console.log('👑 Primary Super Admin created: admin@cmkindia.com (Password: Admin@123456)');
    // 8. Insert all 106 genuine employees from Excel master
    console.log(`⏳ Inserting ${employeesList.length} genuine employees...`);
    let count = 0;
    for (const empData of employeesList) {
        count++;
        const deptId = deptMap[empData.department] || null;
        const deptInfo = departmentDefinitions.find((d) => d.name === empData.department);
        const reportingManager = deptInfo?.hodName || 'Ghanshyambhai Chovatiya';
        // Assign avatar placeholder
        const avatarUrl = empData.gender === 'Female'
            ? `https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80`
            : `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80`;
        // Avoid collision with master admin email
        let userEmail = empData.email.toLowerCase().trim();
        if (userEmail === 'admin@cmkindia.com') {
            userEmail = `emp${empData.code}@cmkindia.com`;
        }
        const createdUser = await prisma.user.create({
            data: {
                companyId: company.id,
                roleId: empData.role_id,
                name: empData.name,
                email: userEmail,
                password: defaultPassword,
                phone: empData.phone,
                status: 'active',
                avatar: avatarUrl,
            },
        });
        const createdEmp = await prisma.employee.create({
            data: {
                companyId: company.id,
                userId: createdUser.id,
                employeeCode: empData.code,
                departmentId: deptId,
                department: empData.department,
                designation: empData.designation,
                branch: empData.branch,
                reportingManagerName: reportingManager,
                joiningDate: new Date(empData.joiningDate),
                phone: empData.phone,
                shift: 'General Shift (09:30 AM - 06:30 PM)',
                status: 'active',
            },
        });
        // Seed baseline leave balance for each employee (1.5 days/month accrual)
        await prisma.leaveBalance.create({
            data: {
                companyId: company.id,
                employeeId: createdEmp.id,
                type: 'LEAVE',
                name: 'Monthly Accrued Leave (1.5 Days/Mo)',
                allocated: 18,
                monthlyAccrual: 1.5,
                used: 2,
                pending: 0,
                remaining: 11.5,
                year: 2026,
            },
        });
        // Seed sample attendance for the current week
        await prisma.attendance.create({
            data: {
                companyId: company.id,
                employeeId: createdEmp.id,
                date: new Date('2026-09-14'),
                punchIn: '09:28 AM',
                punchOut: '06:32 PM',
                workingHours: '09h 04m',
                status: 'present',
                location: `${empData.branch} Office`,
                geofenceValid: true,
            },
        });
    }
    // 9. Log Audit Entry
    await prisma.auditLog.create({
        data: {
            companyId: company.id,
            userId: masterAdminUser.id,
            event: 'workforce.master_import_completed',
            ipAddress: '127.0.0.1',
            userAgent: 'HRMS Import Script',
            payload: {
                total_employees_imported: employeesList.length,
                departments_count: departmentDefinitions.length,
                status: 'success',
            },
        },
    });
    console.log(`🎉 SUCCESS! Successfully imported ${count} genuine employees across ${departmentDefinitions.length} departments.`);
}
run()
    .catch((err) => {
    console.error('❌ Import failed:', err);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
