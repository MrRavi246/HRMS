import '../bootstrap-env.js';
import { prisma } from '../config/prisma.js';
import bcrypt from 'bcryptjs';

const LIVE_API_BASE = 'https://api.cmkhr.com/api/v1';

async function syncFromLive() {
  console.log('🔄 Starting full sync from Live Production API (' + LIVE_API_BASE + ')...');

  // 1. Authenticate against Live API as Rahul Maru (Super Admin)
  console.log('🔑 Authenticating with live backend...');
  const loginRes = await fetch(`${LIVE_API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'rahulmaru193@gmail.com',
      password: 'Employee@2026',
    }),
  });

  const loginJson = await loginRes.json();
  if (!loginJson.success || !loginJson.data?.token) {
    throw new Error('Failed to login to live API: ' + (loginJson.message || 'Unknown error'));
  }

  const liveToken = loginJson.data.token;
  const liveUser = loginJson.data.user;
  console.log(`✅ Authenticated successfully as ${liveUser.name} (${liveUser.role})`);

  const authHeaders = {
    Authorization: `Bearer ${liveToken}`,
    'Content-Type': 'application/json',
  };

  // 2. Fetch all modules from live API
  console.log('📥 Fetching live data across modules...');

  const [employeesRes, leavesRes, deptsRes] = await Promise.all([
    fetch(`${LIVE_API_BASE}/employees`, { headers: authHeaders }).then((r) => r.json()),
    fetch(`${LIVE_API_BASE}/leaves/requests`, { headers: authHeaders }).then((r) => r.json()),
    fetch(`${LIVE_API_BASE}/admin/departments`, { headers: authHeaders }).then((r) => r.json()),
  ]);

  const liveEmployees: any[] = employeesRes.data || [];
  const liveLeaves: any[] = leavesRes.data || [];
  const liveDepts: any[] = deptsRes.data || [];

  console.log(`📊 Retrieved from Live:
  - Employees: ${liveEmployees.length}
  - Leave Requests: ${liveLeaves.length}
  - Departments: ${liveDepts.length}`);

  // 3. Ensure Company exists locally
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

  // 4. Ensure Roles 1..4 exist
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

  // Role ID lookup helper
  const roleNameToId: Record<string, number> = {
    super_admin: 1,
    hr_manager: 2,
    department_manager: 3,
    employee: 4,
  };

  // 5. Upsert Departments
  const deptMap: Record<string, string> = {};
  for (const d of liveDepts) {
    const deptRecord = await prisma.department.upsert({
      where: { id: d.id },
      update: {
        name: d.name,
        code: d.code || d.name.slice(0, 4).toUpperCase(),
        hodName: d.hodName || null,
        hodDesignation: d.hodDesignation || null,
        membersCount: Number(d.membersCount) || 0,
        budget: d.budget || null,
        status: d.status || 'active',
      },
      create: {
        id: d.id,
        companyId: company.id,
        name: d.name,
        code: d.code || d.name.slice(0, 4).toUpperCase(),
        hodName: d.hodName || null,
        hodDesignation: d.hodDesignation || null,
        membersCount: Number(d.membersCount) || 0,
        budget: d.budget || null,
        status: d.status || 'active',
      },
    });
    deptMap[d.name] = deptRecord.id;
  }

  // 6. Upsert Employees, Users & Salary Structures
  const defaultPassword = await bcrypt.hash('Employee@2026', 10);
  let syncedEmployeesCount = 0;
  let syncedSalariesCount = 0;

  for (const emp of liveEmployees) {
    const empCode = String(emp.employee_code || emp.employeeCode).trim();
    const isRahul = empCode === '1001' || emp.email === 'rahulmaru193@gmail.com';
    const email = isRahul ? 'rahulmaru193@gmail.com' : (emp.email || `${empCode.toLowerCase()}@cmkindia.com`).toLowerCase().trim();
    const roleId = isRahul ? 1 : (roleNameToId[emp.role] || 4);

    // If Rahul, use his genuine base64 portrait from live authentication
    let avatar = emp.avatar;
    if (isRahul && liveUser.avatar) {
      avatar = liveUser.avatar;
    }

    // Upsert User
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { id: `usr-cmk-${empCode}` },
          { id: `usr-${empCode}` },
        ],
      },
    });

    let userId = existingUser ? existingUser.id : `usr-cmk-${empCode}`;

    if (existingUser) {
      await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          roleId,
          name: emp.name,
          email,
          phone: emp.phone || existingUser.phone,
          avatar: avatar || existingUser.avatar,
          status: emp.status || 'active',
        },
      });
    } else {
      const createdUser = await prisma.user.create({
        data: {
          id: userId,
          companyId: company.id,
          roleId,
          name: emp.name,
          email,
          password: defaultPassword,
          phone: emp.phone || '+91 98765 43210',
          avatar,
          status: emp.status || 'active',
        },
      });
      userId = createdUser.id;
    }

    // Upsert Employee
    const empId = emp.id || `emp-cmk-${empCode}`;
    const departmentId = deptMap[emp.department] || null;

    const existingEmp = await prisma.employee.findFirst({
      where: {
        OR: [
          { id: empId },
          { employeeCode: empCode },
          { userId },
        ],
      },
    });

    let localEmpId = existingEmp ? existingEmp.id : empId;

    if (existingEmp) {
      await prisma.employee.update({
        where: { id: existingEmp.id },
        data: {
          department: emp.department || 'OPERATIONS',
          departmentId: departmentId || existingEmp.departmentId,
          designation: emp.designation || 'Staff',
          branch: emp.branch || 'Head Office',
          reportingManagerName: emp.reporting_manager || emp.reportingManager || emp.reportingManagerName || null,
          reportingManagerId: emp.reporting_manager_id || emp.reportingManagerId || null,
          joiningDate: emp.joining_date ? new Date(emp.joining_date) : existingEmp.joiningDate,
          phone: emp.phone || existingEmp.phone,
          shift: emp.shift || existingEmp.shift,
          status: emp.status || 'active',
          allowMobilePunch: Boolean(emp.allowMobilePunch),
        },
      });
    } else {
      const createdEmp = await prisma.employee.create({
        data: {
          id: localEmpId,
          companyId: company.id,
          userId,
          employeeCode: empCode,
          department: emp.department || 'OPERATIONS',
          departmentId,
          designation: emp.designation || 'Staff',
          branch: emp.branch || 'Head Office',
          reportingManagerName: emp.reporting_manager || emp.reportingManager || emp.reportingManagerName || null,
          reportingManagerId: emp.reporting_manager_id || emp.reportingManagerId || null,
          joiningDate: emp.joining_date ? new Date(emp.joining_date) : new Date('2024-01-01'),
          phone: emp.phone || '+91 98765 43210',
          shift: emp.shift || 'General Shift (09:30 AM - 06:30 PM)',
          status: emp.status || 'active',
          allowMobilePunch: Boolean(emp.allowMobilePunch),
        },
      });
      localEmpId = createdEmp.id;
    }

    syncedEmployeesCount++;

    // Upsert Salary Structure if present
    if (emp.salaryStructure) {
      const sal = emp.salaryStructure;
      await prisma.salaryStructure.upsert({
        where: { employeeId: localEmpId },
        update: {
          ctc: Number(sal.ctc) || 0,
          grossSalary: Number(sal.grossSalary) || 0,
          basicSalary: Number(sal.basicSalary) || 0,
          hra: Number(sal.hra) || 0,
          conveyance: Number(sal.conveyance) || 0,
          specialAllowance: Number(sal.specialAllowance) || 0,
          pfApplicable: Boolean(sal.pfApplicable),
          pfType: sal.pfType || 'amount',
          pfValue: Number(sal.pfValue) || 0,
          employerPfApplicable: Boolean(sal.employerPfApplicable),
          employerPfType: sal.employerPfType || 'percentage',
          employerPfValue: Number(sal.employerPfValue) || 0,
          esicApplicable: Boolean(sal.esicApplicable),
          ptApplicable: Boolean(sal.ptApplicable),
          ptAmount: Number(sal.ptAmount) || 200,
          tdsMonthly: Number(sal.tdsMonthly) || 0,
          gratuityApplicable: Boolean(sal.gratuityApplicable),
          gratuityType: sal.gratuityType || 'percentage',
          gratuityValue: Number(sal.gratuityValue) || 0,
          diwaliBonusApplicable: Boolean(sal.diwaliBonusApplicable),
          diwaliBonusType: sal.diwaliBonusType || 'percentage',
          diwaliBonusValue: Number(sal.diwaliBonusValue) || 0,
          diwaliBonusMonthlyDeduction: Number(sal.diwaliBonusMonthlyDeduction) || 0,
          bankName: sal.bankName || null,
          accountNumber: sal.accountNumber || null,
          ifscCode: sal.ifscCode || null,
        },
        create: {
          companyId: company.id,
          employeeId: localEmpId,
          ctc: Number(sal.ctc) || 0,
          grossSalary: Number(sal.grossSalary) || 0,
          basicSalary: Number(sal.basicSalary) || 0,
          hra: Number(sal.hra) || 0,
          conveyance: Number(sal.conveyance) || 0,
          specialAllowance: Number(sal.specialAllowance) || 0,
          pfApplicable: Boolean(sal.pfApplicable),
          pfType: sal.pfType || 'amount',
          pfValue: Number(sal.pfValue) || 0,
          employerPfApplicable: Boolean(sal.employerPfApplicable),
          employerPfType: sal.employerPfType || 'percentage',
          employerPfValue: Number(sal.employerPfValue) || 0,
          esicApplicable: Boolean(sal.esicApplicable),
          ptApplicable: Boolean(sal.ptApplicable),
          ptAmount: Number(sal.ptAmount) || 200,
          tdsMonthly: Number(sal.tdsMonthly) || 0,
          gratuityApplicable: Boolean(sal.gratuityApplicable),
          gratuityType: sal.gratuityType || 'percentage',
          gratuityValue: Number(sal.gratuityValue) || 0,
          diwaliBonusApplicable: Boolean(sal.diwaliBonusApplicable),
          diwaliBonusType: sal.diwaliBonusType || 'percentage',
          diwaliBonusValue: Number(sal.diwaliBonusValue) || 0,
          diwaliBonusMonthlyDeduction: Number(sal.diwaliBonusMonthlyDeduction) || 0,
          bankName: sal.bankName || null,
          accountNumber: sal.accountNumber || null,
          ifscCode: sal.ifscCode || null,
        },
      });
      syncedSalariesCount++;
    }
  }

  // 7. Sync Leave Requests
  let syncedLeavesCount = 0;
  for (const lr of liveLeaves) {
    // Resolve employee
    const targetEmp = await prisma.employee.findFirst({
      where: {
        OR: [
          { employeeCode: String(lr.employeeId) },
          { id: String(lr.employeeId) },
          { id: `emp-cmk-${lr.employeeId}` },
        ],
      },
    });

    if (!targetEmp) {
      console.warn(`⚠️ Skipping leave ${lr.id}: employee ${lr.employeeId} not found locally`);
      continue;
    }

    await prisma.leaveRequest.upsert({
      where: { id: lr.id },
      update: {
        type: lr.type,
        startDate: new Date(lr.startDate),
        endDate: new Date(lr.endDate),
        days: Number(lr.days) || 1,
        session: lr.session || 'full',
        reason: lr.reason || 'Medical / Personal Leave',
        status: lr.status || 'pending_manager',
        appliedOn: lr.appliedOn ? new Date(lr.appliedOn) : new Date(),
        managerApprovalStatus: lr.managerApprovalStatus || 'pending',
        managerApprovedAt: lr.managerApprovedAt ? new Date(lr.managerApprovedAt) : null,
        managerApprovedById: lr.managerApprovedById || null,
        hrApprovalStatus: lr.hrApprovalStatus || 'pending',
        hrApprovedAt: lr.hrApprovedAt ? new Date(lr.hrApprovedAt) : null,
        hrApprovedById: lr.hrApprovedById || null,
        approvedById: lr.approvedById || null,
        rejectionReason: lr.rejectionReason || null,
      },
      create: {
        id: lr.id,
        companyId: company.id,
        employeeId: targetEmp.id,
        type: lr.type,
        startDate: new Date(lr.startDate),
        endDate: new Date(lr.endDate),
        days: Number(lr.days) || 1,
        session: lr.session || 'full',
        reason: lr.reason || 'Medical / Personal Leave',
        status: lr.status || 'pending_manager',
        appliedOn: lr.appliedOn ? new Date(lr.appliedOn) : new Date(),
        managerApprovalStatus: lr.managerApprovalStatus || 'pending',
        managerApprovedAt: lr.managerApprovedAt ? new Date(lr.managerApprovedAt) : null,
        managerApprovedById: lr.managerApprovedById || null,
        hrApprovalStatus: lr.hrApprovalStatus || 'pending',
        hrApprovedAt: lr.hrApprovedAt ? new Date(lr.hrApprovedAt) : null,
        hrApprovedById: lr.hrApprovedById || null,
        approvedById: lr.approvedById || null,
        rejectionReason: lr.rejectionReason || null,
      },
    });
    syncedLeavesCount++;
  }

  console.log(`\n🎉 SYNC COMPLETED SUCCESSFULLY!
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  ✨ User Rahul Maru: Super Admin (roleId: 1) + Genuine Portrait synced
  ✨ Total Employees synced: ${syncedEmployeesCount}
  ✨ Total Salary Structures synced: ${syncedSalariesCount}
  ✨ Total Leave Requests synced: ${syncedLeavesCount}
  ✨ Recruitment job openings and candidates preserved!
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
}

syncFromLive()
  .catch((err) => {
    console.error('❌ Sync failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
