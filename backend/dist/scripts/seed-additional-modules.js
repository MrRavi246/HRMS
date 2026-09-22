import { prisma } from '../config/prisma.js';
async function seedModules() {
    console.log('🌱 Seeding sample organizational assets, jobs, candidates, expenses, and tasks...');
    const company = await prisma.company.findFirst();
    if (!company)
        throw new Error('Company not found');
    const companyId = company.id;
    const employees = await prisma.employee.findMany({
        where: { companyId },
        include: { user: true },
        take: 5,
    });
    if (employees.length === 0)
        throw new Error('No employees found');
    const emp1 = employees[0];
    const emp2 = employees[1] || emp1;
    const emp3 = employees[2] || emp1;
    // 1. Assets
    const assetCount = await prisma.asset.count({ where: { companyId } });
    if (assetCount === 0) {
        await prisma.asset.createMany({
            data: [
                {
                    companyId,
                    name: 'MacBook Pro M3 Max 16"',
                    category: 'Laptop',
                    serialNumber: 'C02G4589MD6R',
                    assetCode: 'AST-LPT-001',
                    employeeId: emp1.id,
                    status: 'in_use',
                    warrantyExpiry: new Date('2027-10-15'),
                },
                {
                    companyId,
                    name: 'Dell XPS 15 Enterprise (i9, 32GB)',
                    category: 'Laptop',
                    serialNumber: 'DL-XPS-9530-99',
                    assetCode: 'AST-LPT-002',
                    employeeId: emp2.id,
                    status: 'in_use',
                    warrantyExpiry: new Date('2026-11-20'),
                },
                {
                    companyId,
                    name: 'Lenovo ThinkPad P16 Workstation',
                    category: 'Desktop',
                    serialNumber: 'LNV-TP-488910',
                    assetCode: 'AST-WRK-003',
                    employeeId: emp3.id,
                    status: 'in_use',
                    warrantyExpiry: new Date('2027-04-10'),
                },
                {
                    companyId,
                    name: 'Apple iPad Pro 12.9" (Inventory Control)',
                    category: 'Mobile',
                    serialNumber: 'DMP89410Q1',
                    assetCode: 'AST-TAB-004',
                    employeeId: null,
                    status: 'available',
                    warrantyExpiry: new Date('2027-01-01'),
                },
            ],
        });
        console.log('✅ Assets seeded.');
    }
    // 2. Recruitment: Job Openings
    const jobCount = await prisma.jobOpening.count({ where: { companyId } });
    let job1Id = '';
    if (jobCount === 0) {
        const job1 = await prisma.jobOpening.create({
            data: {
                companyId,
                title: 'Senior Financial Analyst & Tax Auditor',
                department: 'ACCOUNT',
                location: 'Rajkot Head Office',
                experience: '4-7 Years',
                vacancies: 2,
                status: 'active',
                salaryRange: '₹6,00,000 - ₹9,50,000 P.A.',
            },
        });
        job1Id = job1.id;
        await prisma.jobOpening.create({
            data: {
                companyId,
                title: 'Production & Logistics Coordinator',
                department: 'PRODUCTION',
                location: 'Factory Unit 01',
                experience: '2-5 Years',
                vacancies: 3,
                status: 'active',
                salaryRange: '₹3,50,000 - ₹5,50,000 P.A.',
            },
        });
        console.log('✅ Job Openings seeded.');
    }
    // 3. Candidates
    const candCount = await prisma.candidate.count({ where: { companyId } });
    if (candCount === 0 && job1Id) {
        await prisma.candidate.createMany({
            data: [
                {
                    companyId,
                    jobOpeningId: job1Id,
                    name: 'Bhavin Pareshbhai Mehta',
                    role: 'Senior Financial Analyst',
                    email: 'bhavin.mehta@gmail.com',
                    phone: '9825123456',
                    status: 'in_interview',
                    matchScore: 94,
                    experience: '5.5 Years',
                    source: 'LinkedIn',
                    aiRecommendation: 'Strong match for senior taxation and GST compliance requirements. Proven track record in manufacturing audits.',
                    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                },
                {
                    companyId,
                    jobOpeningId: job1Id,
                    name: 'Pooja Nilesh Shah',
                    role: 'Accounts Executive',
                    email: 'pooja.shah@outlook.com',
                    phone: '9724188765',
                    status: 'shortlisted',
                    matchScore: 88,
                    experience: '4 Years',
                    source: 'Naukri',
                    aiRecommendation: 'Solid background in ledger balancing and accounts payable. Excellent communication and analytical skills.',
                    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
                },
            ],
        });
        console.log('✅ Candidates seeded.');
    }
    // 4. Expense Claims
    const expCount = await prisma.expenseClaim.count({ where: { companyId } });
    if (expCount === 0) {
        await prisma.expenseClaim.createMany({
            data: [
                {
                    companyId,
                    employeeId: emp2.id,
                    title: 'Client Onsite Review & Travel Reimbursement',
                    category: 'Travel',
                    amount: 3450,
                    date: new Date('2026-09-10'),
                    status: 'approved',
                    receiptUrl: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop&q=80',
                },
                {
                    companyId,
                    employeeId: emp3.id,
                    title: 'Official Stationery & Dispatch Consumables',
                    category: 'Office',
                    amount: 1850,
                    date: new Date('2026-09-12'),
                    status: 'pending',
                    receiptUrl: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop&q=80',
                },
            ],
        });
        console.log('✅ Expense claims seeded.');
    }
    // 5. Tasks
    const taskCount = await prisma.task.count({ where: { companyId } });
    if (taskCount === 0) {
        await prisma.task.create({
            data: {
                companyId,
                title: 'Complete Q3 Statutory Tax & PF Audit Documentation',
                description: 'Assemble all September payroll registers, challans, and ESIC schedules for board review.',
                priority: 'urgent',
                dueDate: new Date('2026-09-30'),
                assignedToId: emp2.id,
                createdById: emp1.user.id,
                progress: 65,
                completed: false,
                taskType: 'approval_request',
                subtasks: {
                    create: [
                        { title: 'Reconcile PF Challan ECR file', done: true },
                        { title: 'Verify ESIC wage limit exclusions', done: true },
                        { title: 'Submit signoff report to Director', done: false },
                    ],
                },
            },
        });
        console.log('✅ Tasks seeded.');
    }
    console.log('🎉 All organizational modules populated with operational data!');
}
seedModules()
    .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
