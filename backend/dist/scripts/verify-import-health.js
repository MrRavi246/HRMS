import { prisma } from '../config/prisma.js';
import { AuthService } from '../services/auth.service.js';
async function main() {
    console.log('🩺 Verifying CMK HRMS Production Data Import Health...');
    // 1. Verify Company
    const company = await prisma.company.findFirst({
        where: { slug: 'cmk-enterprise' },
    });
    if (!company)
        throw new Error('Company cmk-enterprise not found');
    console.log(`✅ Company: ${company.name} (${company.slug})`);
    // 2. Counts Check
    const userCount = await prisma.user.count({ where: { companyId: company.id } });
    const empCount = await prisma.employee.count({ where: { companyId: company.id } });
    const salCount = await prisma.salaryStructure.count({ where: { companyId: company.id } });
    const leaveCount = await prisma.leaveBalance.count({ where: { companyId: company.id } });
    const deptCount = await prisma.department.count({ where: { companyId: company.id } });
    const branchCount = await prisma.branch.count({ where: { companyId: company.id } });
    console.log(`✅ Users Count: ${userCount} (1 Master Admin + 109 Personnel)`);
    console.log(`✅ Employees Count: ${empCount} (1 Master Admin + 109 Personnel)`);
    console.log(`✅ Salary Structures Count: ${salCount}`);
    console.log(`✅ Leave Balances Count: ${leaveCount}`);
    console.log(`✅ Departments Count: ${deptCount}`);
    console.log(`✅ Branches Count: ${branchCount}`);
    if (userCount !== 110 || empCount !== 110 || salCount !== 109 || leaveCount !== 109) {
        throw new Error(`Record count mismatch: Users=${userCount}, Emps=${empCount}, Sal=${salCount}, Leave=${leaveCount}`);
    }
    // 3. Aggregate Financial Verification
    const salaries = await prisma.salaryStructure.findMany({
        where: { companyId: company.id },
    });
    const totalGross = Math.round(salaries.reduce((acc, s) => acc + s.grossSalary, 0));
    const totalBasic = Math.round(salaries.reduce((acc, s) => acc + s.basicSalary, 0));
    const totalHra = Math.round(salaries.reduce((acc, s) => acc + s.hra, 0));
    const totalSpecial = Math.round(salaries.reduce((acc, s) => acc + s.specialAllowance, 0));
    const totalAnnualCtc = Math.round(salaries.reduce((acc, s) => acc + s.ctc, 0));
    console.log('💰 Financial Reconciliation Check:');
    console.log(`   Monthly Gross: ₹${totalGross.toLocaleString('en-IN')} (Target: ₹35,89,501)`);
    console.log(`   Monthly Basic: ₹${totalBasic.toLocaleString('en-IN')} (Target: ₹23,48,471)`);
    console.log(`   Monthly HRA: ₹${totalHra.toLocaleString('en-IN')} (Target: ₹10,08,199)`);
    console.log(`   Monthly Other Allowances: ₹${totalSpecial.toLocaleString('en-IN')} (Target: ₹2,32,831)`);
    console.log(`   Annual CTC: ₹${totalAnnualCtc.toLocaleString('en-IN')} (Target: ₹4,37,12,388)`);
    if (totalGross !== 3589501 || totalAnnualCtc !== 43712388) {
        throw new Error('Financial sum mismatch against verified Excel totals!');
    }
    // 4. Test Key Authentication Scenarios
    console.log('🔑 Authentication Verifications:');
    // a. Master Super Admin
    const adminAuth = await AuthService.login({ email: 'admin@cmkindia.com', password: 'SuperAdmin@2026' }, {});
    console.log(`   ✅ Master Admin login successful: ${adminAuth.user.name} (${adminAuth.user.email})`);
    // b. Employee Code Login
    const empAuth = await AuthService.login({ email: '12', password: 'Employee@2026' }, {});
    console.log(`   ✅ Employee numeric code '12' login successful: ${empAuth.user.name} (${empAuth.user.email})`);
    // c. Department Manager Login
    const mgrAuth = await AuthService.login({ email: '8', password: 'DeptManager@2026' }, {});
    console.log(`   ✅ Dept Manager code '8' login successful: ${mgrAuth.user.name} (${mgrAuth.user.role})`);
    // d. HR Manager Login
    const hrAuth = await AuthService.login({ email: '1045', password: 'HRManager@2026' }, {});
    console.log(`   ✅ HR Manager code '1045' login successful: ${hrAuth.user.name} (${hrAuth.user.role})`);
    // e. Executive Director Login
    const dirAuth = await AuthService.login({ email: '112', password: 'DeptManager@2026' }, {});
    console.log(`   ✅ Director code '112' login successful: ${dirAuth.user.name}`);
    // f. Previously Missing New Hires
    const newHire1 = await AuthService.login({ email: '10028', password: 'Employee@2026' }, {});
    console.log(`   ✅ New Hire (Indore) '10028' login successful: ${newHire1.user.name}`);
    const ceoAuth = await AuthService.login({ email: '1001', password: 'DeptManager@2026' }, {});
    console.log(`   ✅ CEO code '1001' login successful: ${ceoAuth.user.name}`);
    // 5. Verify Profile + Leave + Salary relations for an employee
    const ronak = await prisma.employee.findUnique({
        where: { employeeCode: '12' },
        include: { salaryStructure: true, leaveBalances: true },
    });
    if (!ronak || !ronak.salaryStructure || ronak.leaveBalances.length === 0) {
        throw new Error('Relation check failed for employee 12');
    }
    console.log(`✅ Profile Integrity Check for ${ronak.employeeCode}:`);
    console.log(`   Gross Salary: ₹${ronak.salaryStructure.grossSalary.toLocaleString('en-IN')}`);
    console.log(`   Annual CTC: ₹${ronak.salaryStructure.ctc.toLocaleString('en-IN')}`);
    console.log(`   Bank: ${ronak.salaryStructure.bankName} (${ronak.salaryStructure.accountNumber})`);
    console.log(`   Leave Type: ${ronak.leaveBalances[0].type} | Available: ${ronak.leaveBalances[0].remaining} days`);
    console.log('\n🎉 ALL PRODUCTION IMPORT HEALTH CHECKS PASSED WITH 100% ACCURACY!');
}
main()
    .catch((e) => {
    console.error('❌ Verification failed:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
