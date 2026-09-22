import { prisma } from '../config/prisma.js';
import { signToken } from '../utils/jwt.js';
const BASE_URL = 'http://localhost:5001/api/v1';
async function request(path, options = {}, token) {
    const url = `${BASE_URL}${path.startsWith('/') ? path : '/' + path}`;
    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
    };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(url.toString(), {
        method: options.method || 'GET',
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        const data = await res.json();
        return { status: res.status, data, headers: res.headers };
    }
    else {
        const text = await res.text();
        return { status: res.status, data: text, headers: res.headers };
    }
}
async function verifyAll() {
    console.log('===============================================================');
    console.log('🔒 CMK HRMS PRODUCTION TEST SUITE & SECURITY AUDIT RUNNER');
    console.log('===============================================================\n');
    let passed = 0;
    let failed = 0;
    function assert(condition, testName, detail) {
        if (condition) {
            console.log(`  ✅ [PASS] ${testName}${detail ? ` (${detail})` : ''}`);
            passed++;
        }
        else {
            console.error(`  ❌ [FAIL] ${testName}${detail ? ` (${detail})` : ''}`);
            failed++;
        }
    }
    // --- 1. HEALTH & DATABASE PING ---
    console.log('--- 1. Infrastructure & Live Database Ping ---');
    const health = await request('/health');
    assert(health.status === 200, 'Health endpoint responds 200');
    assert(health.data.database === 'connected', 'Database connection status is connected');
    assert(typeof health.data.dbLatencyMs === 'number', `DB Latency: ${health.data.dbLatencyMs}ms`);
    // --- 2. AUTHENTICATION & TOKEN ELEVATION GUARD ---
    console.log('\n--- 2. Authentication & Credential Security ---');
    const badLogin = await request('/auth/login', {
        method: 'POST',
        body: { email: 'admin@cmkindia.com', password: 'WrongPassword!999' },
    });
    assert(badLogin.status === 401, 'Negative Test: Invalid password rejected with 401');
    const adminLogin = await request('/auth/login', {
        method: 'POST',
        body: { email: 'admin@cmkindia.com', password: 'Admin@123456' },
    });
    assert(adminLogin.status === 200, 'Admin login successful with 200');
    const adminToken = adminLogin.data.data.token;
    assert(Boolean(adminToken), 'JWT token issued for admin session');
    const me = await request('/auth/me', {}, adminToken);
    assert(me.status === 200, 'GET /auth/me returns admin identity', me.data.data.name);
    // --- 3. RBAC & PRIVILEGE ELEVATION NEGATIVE TESTS ---
    console.log('\n--- 3. Role-Based Access Control (RBAC) & BOLA Protection ---');
    // Generate authentic signed JWT token for a real employee (role: employee)
    const employeeUser = await prisma.user.findFirst({
        where: { role: { name: 'employee' }, status: 'active' },
        include: { role: true },
    });
    if (!employeeUser) {
        throw new Error('No employee user found in DB for RBAC verification');
    }
    const empToken = signToken({
        userId: employeeUser.id,
        email: employeeUser.email,
        role: employeeUser.role.name,
        companyId: employeeUser.companyId,
    });
    assert(Boolean(empToken), `Genuine employee JWT issued for ${employeeUser.name} (${employeeUser.role.name})`);
    // Negative test: Employee trying to generate payroll
    const empPayrollGen = await request('/payroll/generate', {
        method: 'POST',
        body: { month: 'March', year: 2026 },
    }, empToken);
    assert(empPayrollGen.status === 403, 'RBAC Guard: Regular employee blocked from POST /payroll/generate (403 Forbidden)');
    // Negative test: Employee trying to export master employee list
    const empExport = await request('/export/employees', {}, empToken);
    assert(empExport.status === 403, 'RBAC Guard: Regular employee blocked from GET /export/employees (403 Forbidden)');
    // Negative test: Employee trying to export NEFT batch
    const empNeft = await request('/export/payroll/neft', {}, empToken);
    assert(empNeft.status === 403, 'RBAC Guard: Regular employee blocked from GET /export/payroll/neft (403 Forbidden)');
    // Negative test: Unauthenticated request to export
    const unauthExport = await request('/export/employees', {});
    assert(unauthExport.status === 401, 'Auth Guard: Unauthenticated request to /export/employees rejected (401 Unauthorized)');
    // --- 4. ORGANIZATIONAL HIERARCHY & MASTER DATA ---
    console.log('\n--- 4. Master Data & Organizational Hierarchy ---');
    const emps = await request('/employees', {}, adminToken);
    assert(emps.status === 200, 'GET /employees returns master employee list');
    assert(emps.data.data.length >= 100, `Active employee count in database: ${emps.data.data.length}`);
    const depts = await request('/admin/departments', {}, adminToken);
    assert(depts.status === 200, `Departments count: ${depts.data.data.length}`);
    const branches = await request('/admin/branches', {}, adminToken);
    assert(branches.status === 200, `Branches count: ${branches.data.data.length}`);
    const designations = await request('/admin/designations', {}, adminToken);
    assert(designations.status === 200, `Designations count: ${designations.data.data.length}`);
    const orgHierarchy = await request('/admin/org-hierarchy', {}, adminToken);
    assert(orgHierarchy.status === 200, `Org hierarchy nodes loaded: ${orgHierarchy.data.data.length}`);
    const auditLogs = await request('/admin/audit-logs', {}, adminToken);
    assert(auditLogs.status === 200, `Audit logs loaded: ${auditLogs.data.data.length}`);
    // --- 5. ATTENDANCE & BIOMETRICS SUITE ---
    console.log('\n--- 5. Attendance & Biometric Data ---');
    const attToday = await request('/attendance/today', {}, adminToken);
    assert(attToday.status === 200, `Attendance Today: Checked-in count: ${attToday.data.data.checkedIn}`);
    const attStats = await request('/attendance/stats', {}, adminToken);
    assert(attStats.status === 200, `Attendance Stats: Present: ${attStats.data.data.presentCount}, Late: ${attStats.data.data.lateCount}`);
    // --- 6. PAYROLL & STATUTORY DEDUCTIONS ---
    console.log('\n--- 6. Payroll & Indian Statutory Engine ---');
    const payrollSummary = await request('/payroll/summary', {}, adminToken);
    assert(payrollSummary.status === 200, 'GET /payroll/summary returns financial aggregate');
    assert(payrollSummary.data.data.totalGross > 0, `Total Gross: ₹${payrollSummary.data.data.totalGross.toLocaleString('en-IN')}`);
    const payslips = await request('/payroll/payslips', {}, adminToken);
    assert(payslips.status === 200, `Payslips loaded: ${payslips.data.data.length}`);
    const diwaliBonus = await request('/payroll/diwali-bonus', {}, adminToken);
    assert(diwaliBonus.status === 200, `Diwali Bonus ledger records: ${diwaliBonus.data.data.length}`);
    const loansSummary = await request('/loans/summary', {}, adminToken);
    assert(loansSummary.status === 200, `Loans Summary: ${loansSummary.data.data.activeLoansCount} active loans`);
    // --- 7. DOCUMENT MANAGEMENT & LETTER GENERATION ---
    console.log('\n--- 7. Document Management & Template Generator ---');
    const docs = await request('/documents', {}, adminToken);
    assert(docs.status === 200, `Documents in repository: ${docs.data.data.length}`);
    const letterTest = await request('/documents/generate-letter', {
        method: 'POST',
        body: {
            templateType: 'offer',
            employeeName: 'Pooja Sharma',
            designation: 'Senior Frontend Engineer',
            department: 'Technology',
            ctcAmount: '₹14,50,000/-',
        },
    }, adminToken);
    assert(letterTest.status === 200, 'POST /documents/generate-letter returns rendered HTML letter');
    assert(typeof letterTest.data === 'string' && letterTest.data.includes('OFFER LETTER'), 'Generated letter contains official offer content');
    // --- 8. EXPORT SUITE (CSV & NEFT BATCH) ---
    console.log('\n--- 8. Real Corporate Export Suite ---');
    const empCsv = await request('/export/employees', {}, adminToken);
    assert(empCsv.status === 200, 'GET /export/employees returns RFC-4180 CSV data');
    assert(typeof empCsv.data === 'string' && empCsv.data.includes('Employee Code,Full Name'), 'Employee CSV contains correct column headers');
    const regCsv = await request('/export/payroll/register?month=February&year=2026', {}, adminToken);
    assert(regCsv.status === 200, 'GET /export/payroll/register returns monthly register CSV');
    assert(typeof regCsv.data === 'string' && regCsv.data.includes('Employee Code,Employee Name,Department'), 'Payroll Register CSV headers valid');
    const neftBatch = await request('/export/payroll/neft?month=February&year=2026', {}, adminToken);
    assert(neftBatch.status === 200, 'GET /export/payroll/neft returns bank-ready NEFT batch file');
    assert(typeof neftBatch.data === 'string' && neftBatch.data.includes('Transaction Ref,Beneficiary Name'), 'NEFT batch columns match Indian banking specs');
    const attCsv = await request('/export/attendance?month=February&year=2026', {}, adminToken);
    assert(attCsv.status === 200, 'GET /export/attendance returns attendance summary register');
    assert(typeof attCsv.data === 'string' && attCsv.data.includes('Employee Code,Employee Name'), 'Attendance CSV headers valid');
    // --- SUMMARY ---
    console.log('\n===============================================================');
    console.log(`🏁 TEST AUDIT COMPLETE: ${passed} PASSED, ${failed} FAILED`);
    console.log('===============================================================');
    if (failed > 0) {
        process.exit(1);
    }
}
verifyAll().catch((err) => {
    console.error('Fatal execution error:', err);
    process.exit(1);
});
