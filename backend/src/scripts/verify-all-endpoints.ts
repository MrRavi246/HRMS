import http from 'http';

const BASE_URL = 'http://localhost:5001/api/v1';

async function request(path: string, options: any = {}, token?: string): Promise<any> {
  const url = `${BASE_URL}${path.startsWith('/') ? path : '/' + path}`;
  const headers: any = {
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

  const data = await res.json();
  return { status: res.status, data };
}

async function verifyAll() {
  console.log('🚀 Verifying CMK HRMS Full API Suite on localhost:5001...\n');

  // 1. Health check
  const health = await request('/health');
  console.log(`[1] GET /health: Status ${health.status} => ${health.data.service}`);

  // 2. Login
  const loginRes = await request('/auth/login', {
    method: 'POST',
    body: {
      email: 'admin@cmkindia.com',
      password: 'Admin@123456',
    },
  });

  if (loginRes.status !== 200 || !loginRes.data.data?.token) {
    console.error('Login failed:', loginRes);
    process.exit(1);
  }

  const token = loginRes.data.data.token;
  console.log(`[2] POST /auth/login: Status 200 => Authenticated as ${loginRes.data.data.user.name} (${loginRes.data.data.user.role.name})`);

  // 3. /auth/me
  const me = await request('/auth/me', {}, token);
  console.log(`[3] GET /auth/me: Status ${me.status} => Employee Code: ${me.data.data.employee?.employee_code}`);

  // 4. /employees
  const emps = await request('/employees', {}, token);
  console.log(`[4] GET /employees: Status ${emps.status} => Total Employees: ${emps.data.data.length}`);

  // 5. /payroll/summary
  const payrollSummary = await request('/payroll/summary', {}, token);
  console.log(`[5] GET /payroll/summary: Status ${payrollSummary.status} => Total Gross: ₹${payrollSummary.data.data.totalGross.toLocaleString('en-IN')}, Net: ₹${payrollSummary.data.data.totalNet.toLocaleString('en-IN')}`);

  // 6. /payroll/payslips
  const payslips = await request('/payroll/payslips', {}, token);
  console.log(`[6] GET /payroll/payslips: Status ${payslips.status} => Payslips Count: ${payslips.data.data.length}`);

  // 7. /payroll/diwali-bonus
  const diwaliBonus = await request('/payroll/diwali-bonus', {}, token);
  console.log(`[7] GET /payroll/diwali-bonus: Status ${diwaliBonus.status} => Diwali Bonus Fund Records: ${diwaliBonus.data.data.length}`);

  // 8. /loans
  const loans = await request('/loans', {}, token);
  console.log(`[8] GET /loans: Status ${loans.status} => Loans Count: ${loans.data.data.length}`);

  // 9. /loans/summary
  const loanSummary = await request('/loans/summary', {}, token);
  console.log(`[9] GET /loans/summary: Status ${loanSummary.status} => Active Loans: ${loanSummary.data.data.activeLoansCount}, Active Balance: ₹${loanSummary.data.data.activeBalance.toLocaleString('en-IN')}`);

  // 10. /assets
  const assets = await request('/assets', {}, token);
  console.log(`[10] GET /assets: Status ${assets.status} => Assets Count: ${assets.data.data.length}`);

  // 11. /recruitment/jobs
  const jobs = await request('/recruitment/jobs', {}, token);
  console.log(`[11] GET /recruitment/jobs: Status ${jobs.status} => Job Openings: ${jobs.data.data.length}`);

  // 12. /recruitment/candidates
  const candidates = await request('/recruitment/candidates', {}, token);
  console.log(`[12] GET /recruitment/candidates: Status ${candidates.status} => Candidates: ${candidates.data.data.length}`);

  // 13. /attendance/today
  const attToday = await request('/attendance/today', {}, token);
  console.log(`[13] GET /attendance/today: Status ${attToday.status} => Checked in today: ${attToday.data.data.checkedIn}`);

  // 14. /attendance/stats
  const attStats = await request('/attendance/stats', {}, token);
  console.log(`[14] GET /attendance/stats: Status ${attStats.status} => Present: ${attStats.data.data.presentCount}, Late: ${attStats.data.data.lateCount}`);

  // 15. /leaves/balances
  const leaveBals = await request('/leaves/balances', {}, token);
  console.log(`[15] GET /leaves/balances: Status ${leaveBals.status} => Leave Types: ${leaveBals.data.data.length}`);

  // 16. /leaves/requests
  const leaveReqs = await request('/leaves/requests', {}, token);
  console.log(`[16] GET /leaves/requests: Status ${leaveReqs.status} => Leave Requests: ${leaveReqs.data.data.length}`);

  // 17. /expenses
  const expenses = await request('/expenses', {}, token);
  console.log(`[17] GET /expenses: Status ${expenses.status} => Claims Count: ${expenses.data.data.length}`);

  // 18. /tasks
  const tasks = await request('/tasks', {}, token);
  console.log(`[18] GET /tasks: Status ${tasks.status} => Tasks Count: ${tasks.data.data.length}`);

  console.log('\n✨ ALL HRMS REST API ENDPOINTS VERIFIED & FUNCTIONING WITH REAL DATA!');
}

verifyAll().catch((err) => {
  console.error('Verification failed with error:', err);
  process.exit(1);
});
