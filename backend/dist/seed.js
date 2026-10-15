import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { prisma } from './config/prisma.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
async function main() {
    console.log('🌱 Starting database seeding for CMK Enterprise HRMS...');
    // 1. Read genuine employee master data (with CTC and leave if available)
    const ctcDataPath = path.resolve(__dirname, './data/employees_master_ctc.json');
    const baseDataPath = path.resolve(__dirname, './data/employees.json');
    let employeesList = [];
    if (fs.existsSync(ctcDataPath)) {
        employeesList = JSON.parse(fs.readFileSync(ctcDataPath, 'utf-8'));
        console.log(`📋 Loaded ${employeesList.length} genuine employee records with full CTC from master.`);
    }
    else if (fs.existsSync(baseDataPath)) {
        employeesList = JSON.parse(fs.readFileSync(baseDataPath, 'utf-8'));
        console.log(`📋 Loaded ${employeesList.length} genuine employee records from base master.`);
    }
    else {
        throw new Error('Master employee data file not found');
    }
    // 2. Upsert Company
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
    // 3. Create Roles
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
    // 4. Purge any previous records for clean seeding
    await prisma.attendance.deleteMany({ where: { companyId: company.id } });
    await prisma.leaveRequest.deleteMany({ where: { companyId: company.id } });
    await prisma.leaveBalance.deleteMany({ where: { companyId: company.id } });
    await prisma.payslip.deleteMany({ where: { companyId: company.id } });
    await prisma.salaryStructure.deleteMany({ where: { companyId: company.id } });
    await prisma.expenseClaim.deleteMany({ where: { companyId: company.id } });
    await prisma.asset.deleteMany({ where: { companyId: company.id } });
    await prisma.subtask.deleteMany({});
    await prisma.task.deleteMany({ where: { companyId: company.id } });
    await prisma.candidate.deleteMany({ where: { companyId: company.id } });
    await prisma.jobOpening.deleteMany({ where: { companyId: company.id } });
    await prisma.auditLog.deleteMany({ where: { companyId: company.id } });
    await prisma.employee.deleteMany({ where: { companyId: company.id } });
    await prisma.user.deleteMany({ where: { companyId: company.id } });
    await prisma.department.deleteMany({ where: { companyId: company.id } });
    // 5. Create 11 Company Departments
    const departmentDefinitions = [
        { id: 'dept-prod', name: 'PRODUCTION', code: 'PROD', hodName: 'Malaviya Nitinkumar Vishnubhai', hodDesignation: 'OPERATION HEAD', membersCount: 52 },
        { id: 'dept-sales', name: 'SALES_MARKETING', code: 'SALES', hodName: 'Daxini Charmi Bharatbhai', hodDesignation: 'MANAGER', membersCount: 26 },
        { id: 'dept-disp', name: 'DISPATCH', code: 'DISPATCH', hodName: 'Rathod Aavesh Sazidbhai', hodDesignation: 'MANAGER', membersCount: 9 },
        { id: 'dept-acc', name: 'ACCOUNT', code: 'ACCOUNT', hodName: 'Raviraj Mandaliya', hodDesignation: 'MANAGER', membersCount: 3 },
        { id: 'dept-mgmt', name: 'MANAGEMENT', code: 'MGMT', hodName: 'Ghanshyambhai Chovatiya', hodDesignation: 'DIRECTOR', membersCount: 7 },
        { id: 'dept-qcqa', name: 'QC_QA', code: 'QCQA', hodName: 'Jayeshkumar Premajibhai Chaudhari', hodDesignation: 'MANAGER', membersCount: 3 },
        { id: 'dept-hr', name: 'HR _ADMIN', code: 'HRADMIN', hodName: 'Riddhi Yogesh Puranik', hodDesignation: 'HR EXECUTIVE', membersCount: 3 },
        { id: 'dept-purch', name: 'PURCHASE', code: 'PURCH', hodName: 'Deshani Nikunj Ashokbhai', hodDesignation: 'MANAGER', membersCount: 2 },
        { id: 'dept-store', name: 'STORE', code: 'STORE', hodName: 'Babariya Vipul Babubhai', hodDesignation: 'MANAGER', membersCount: 2 },
        { id: 'dept-npd', name: 'NPD', code: 'NPD', hodName: 'Haresh Viradiya', hodDesignation: 'MANAGER', membersCount: 1 },
        { id: 'dept-it', name: 'IT', code: 'IT', hodName: 'IT Systems Admin', hodDesignation: 'IT EXECUTIVE', membersCount: 1 },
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
                status: 'active',
            },
        });
        deptMap[d.name] = dept.id;
    }
    // 6. Hash default passwords
    const defaultPassword = await bcrypt.hash('Employee@2026', 10);
    const superAdminPassword = await bcrypt.hash('SuperAdmin@2026', 10);
    // 7. Seed primary Super Admin Account (admin@cmkindia.com)
    const masterAdminUser = await prisma.user.create({
        data: {
            id: 'usr-admin-master',
            companyId: company.id,
            roleId: 1, // super_admin
            name: 'Ghanshyambhai Chovatiya',
            email: 'admin@cmkindia.com',
            password: superAdminPassword,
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
            joiningDate: new Date('2019-01-01'),
            phone: '+91 98765 43210',
            shift: 'General Shift (09:30 AM - 06:30 PM)',
            status: 'active',
        },
    });
    // 8. Insert genuine employees
    for (const empData of employeesList) {
        const deptId = deptMap[empData.department] || null;
        const deptInfo = departmentDefinitions.find((d) => d.name === empData.department);
        const reportingManager = deptInfo?.hodName || 'Ghanshyambhai Chovatiya';
        const avatarUrl = empData.gender === 'Female'
            ? `https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80`
            : `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80`;
        let userEmail = empData.email.toLowerCase().trim();
        if (userEmail === 'admin@cmkindia.com') {
            userEmail = `emp${empData.code}@cmkindia.com`;
        }
        const createdUser = await prisma.user.create({
            data: {
                id: `usr-cmk-${empData.code}`,
                companyId: company.id,
                roleId: empData.role_id,
                name: empData.name,
                email: userEmail,
                password: empData.role_id === 1 ? superAdminPassword : defaultPassword,
                phone: empData.phone,
                status: 'active',
                avatar: avatarUrl,
            },
        });
        const createdEmp = await prisma.employee.create({
            data: {
                id: `emp-cmk-${empData.code}`,
                companyId: company.id,
                userId: createdUser.id,
                employeeCode: empData.code,
                departmentId: deptId,
                department: empData.department,
                designation: empData.designation,
                branch: empData.branch,
                workingSite: empData.department === 'PRODUCTION' ? 'Plant' : 'Office',
                reportingManagerName: reportingManager,
                joiningDate: new Date(empData.joiningDate || '2024-01-01'),
                phone: empData.phone,
                shift: 'General Shift (09:30 AM - 06:30 PM)',
                status: 'active',
            },
        });
        // Seed salary structure if present in record
        const ctcPA = Number(empData.ctcPA || 0);
        const grossSalary = Number(empData.grossSalary || 0);
        const basicSalary = empData.basic !== undefined ? Number(empData.basic) : Math.round(grossSalary * 0.6);
        const hra = empData.hra !== undefined ? Number(empData.hra) : Math.round(grossSalary * 0.20);
        const specialAllowance = empData.otherAllowance !== undefined ? Number(empData.otherAllowance) : Math.max(0, grossSalary - basicSalary - hra);
        await prisma.salaryStructure.create({
            data: {
                id: `sal-cmk-${empData.code}`,
                companyId: company.id,
                employeeId: createdEmp.id,
                ctc: ctcPA,
                grossSalary,
                basicSalary,
                hra,
                conveyance: 0,
                specialAllowance,
                pfApplicable: (empData.provFund || 0) > 0 || (empData.pfContribution || 0) > 0,
                pfType: 'amount',
                pfValue: Number(empData.provFund || 1800),
                esicApplicable: (empData.esic || 0) > 0,
                ptApplicable: (empData.pTax || 0) > 0,
                tdsMonthly: Number(empData.tds || 0),
                diwaliBonusApplicable: true,
                diwaliBonusType: 'percentage',
                diwaliBonusValue: 8.33,
                diwaliBonusMonthlyDeduction: 0,
                bankName: empData.bankName || null,
                accountNumber: empData.accountNumber || null,
                ifscCode: empData.bankIfsc || null,
            },
        });
        // Seed Leave Balance
        const openBal = Number(empData.leaveOpening !== undefined ? empData.leaveOpening : 1.5);
        const credBal = Number(empData.leaveCredited !== undefined ? empData.leaveCredited : 7.5);
        const usedBal = Number(empData.leaveConsumed !== undefined ? empData.leaveConsumed : 0);
        const availBal = Number(empData.leaveAvailable !== undefined ? empData.leaveAvailable : openBal + credBal - usedBal);
        await prisma.leaveBalance.create({
            data: {
                id: `leave-cmk-${empData.code}`,
                companyId: company.id,
                employeeId: createdEmp.id,
                type: 'PL',
                name: 'Privilege Leave (Earned Leave)',
                allocated: openBal + credBal,
                monthlyAccrual: 1.5,
                used: usedBal,
                pending: 0,
                remaining: availBal,
                year: 2026,
            },
        });
        // Seed sample attendance record
        await prisma.attendance.create({
            data: {
                id: `att-cmk-${empData.code}-20260923`,
                companyId: company.id,
                employeeId: createdEmp.id,
                date: new Date('2026-09-23'),
                punchIn: '09:28 AM',
                punchOut: '06:32 PM',
                workingHours: '09h 04m',
                status: 'present',
                location: `${empData.branch} Office`,
                geofenceValid: true,
            },
        });
    }
    // 9. Recruitment: Job Openings & Candidates (matching reference UI)
    const job1 = await prisma.jobOpening.create({
        data: {
            companyId: company.id,
            title: 'Senior Full Stack Engineer',
            department: 'Engineering',
            location: 'Bangalore, hybrid',
            experience: '4-7 Years',
            vacancies: 3,
            applicantsCount: 48,
            status: 'active',
            salaryRange: '₹18–26 LPA',
        },
    });
    const job2 = await prisma.jobOpening.create({
        data: {
            companyId: company.id,
            title: 'Product Design Lead',
            department: 'Design and UX',
            location: 'Bangalore, on-site',
            experience: '5-8 Years',
            vacancies: 1,
            applicantsCount: 32,
            status: 'active',
            salaryRange: '₹22–30 LPA',
        },
    });
    const job3 = await prisma.jobOpening.create({
        data: {
            companyId: company.id,
            title: 'HR Operations Executive',
            department: 'People and Culture',
            location: 'Mumbai, on-site',
            experience: '2-4 Years',
            vacancies: 2,
            applicantsCount: 65,
            status: 'active',
            salaryRange: '₹6–9 LPA',
        },
    });
    await prisma.candidate.createMany({
        data: [
            {
                companyId: company.id,
                jobOpeningId: job1.id,
                name: 'Vikram Sengupta',
                role: 'Senior Full Stack Engineer',
                email: 'vikram.sen@outlook.com',
                phone: '+91 99887 76655',
                experience: '5.5 years',
                source: 'LinkedIn',
                matchScore: 96,
                skills: ['React', 'TypeScript', 'Laravel', 'PostgreSQL', 'Tailwind CSS', 'Redis'],
                status: 'recommended',
                aiRecommendation: 'Strong in React architecture, Laravel Eloquent and Redis caching. Suggested for the technical round.',
                avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
            },
            {
                companyId: company.id,
                jobOpeningId: job2.id,
                name: 'Ananya Deshmukh',
                role: 'Product Design Lead',
                email: 'ananya.deshmukh@designhub.in',
                phone: '+91 98221 34567',
                experience: '6 years',
                source: 'Naukri',
                matchScore: 92,
                skills: ['Figma', 'Design systems', 'Fintech UI', 'User research', 'Prototyping'],
                status: 'shortlisted',
                aiRecommendation: 'Track record in B2B SaaS and design systems at scale.',
                avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
            },
            {
                companyId: company.id,
                jobOpeningId: job1.id,
                name: 'Karthik Raja',
                role: 'Senior Full Stack Engineer',
                email: 'karthik.raja@devmail.com',
                phone: '+91 97110 88223',
                experience: '4 years',
                source: 'Career portal',
                matchScore: 84,
                skills: ['React', 'Node.js', 'MySQL', 'Docker'],
                status: 'in_interview',
                aiRecommendation: 'Solid backend background. Small gap in advanced state management.',
                avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80',
            },
        ],
    });
    // 10. Audit Log
    await prisma.auditLog.create({
        data: {
            companyId: company.id,
            userId: masterAdminUser.id,
            event: 'system.seeded_genuine_workforce',
            ipAddress: '127.0.0.1',
            userAgent: 'HRMS Seeder 3.0',
            payload: {
                total_employees: employeesList.length,
                status: 'success',
            },
        },
    });
    console.log(`✅ Database seeded successfully with ${employeesList.length} genuine employees!`);
}
main()
    .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
