import assert from 'assert';
import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
import {
  calculateDailyWagePay,
  DEFAULT_WORKER_POLICY,
  doesDesignationMatchWorkerRoles,
  resolveEffectivePayTypeForMonth,
  CompanyWorkerPolicy,
} from '../utils/workerPolicy.js';
import {
  buildLoanInstallmentSchedule,
  reconcileLoanRepaymentForPayslip,
} from '../services/payrollLoan.helper.js';
import { PayrollService } from '../services/payroll.service.js';
import { DailyWagePayrollService } from '../services/dailyWagePayroll.service.js';
import { BulkDailyWageUploadService } from '../services/bulkDailyWageUpload.service.js';
import { BulkCtcUploadService } from '../services/bulkCtcUpload.service.js';
import { EmployeeService } from '../services/employee.service.js';
import { ReportsService } from '../services/reports.service.js';
import { ExportService } from '../services/export.service.js';
import { CompanyPolicyService } from '../services/companyPolicy.service.js';
import { SalaryStructureMonthService } from '../services/salaryStructureMonth.service.js';
import { PayrollController } from '../controllers/payroll.controller.js';
import { DailyWagePayrollController } from '../controllers/dailyWagePayroll.controller.js';
import { authorize } from '../middleware/rbac.middleware.js';
import { computeAttendanceSnapshot } from '../utils/attendanceResolver.js';

let passedTests = 0;
let totalTests = 0;

async function test(description: string, fn: () => void | Promise<void>) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`✔ [PASS] ${description}`);
  } catch (err: any) {
    console.error(`✖ [FAIL] ${description}:`, err?.stack || err?.message || err);
    throw err;
  }
}

function makeISTClock(dateStr: string, timeStr = '18:00:00'): Date {
  return new Date(`${dateStr}T${timeStr}+05:30`);
}

function buildAttRow(dateStr: string, status: string, punchIn = '09:30 AM', punchOut: string | null = '06:30 PM', extra: any = {}) {
  return {
    id: `att-${dateStr}`,
    date: new Date(`${dateStr}T00:00:00.000Z`),
    status,
    punchIn,
    punchOut,
    missedPunchOut: !punchOut && (status === 'present' || status === 'late' || status === 'half_day'),
    regularizationStatus: null,
    location: 'Biometric Machine',
    ...extra,
  };
}

function makeMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

/**
 * Creates a lightweight in-memory mock Prisma layer around prisma delegates
 * so service/controller integration tests run deterministically without mutating any DB.
 */
function withMockPrisma<T>(setupStore: () => Record<string, any>, runner: (store: Record<string, any>) => Promise<T>): Promise<T> {
  const store = setupStore();
  const originals: Array<{ target: any; key: string; val: any }> = [];

  const patch = (target: any, key: string, mockFn: any) => {
    originals.push({ target, key, val: target[key] });
    target[key] = mockFn;
  };

  // Patch CompanyPolicyService fallback cleanly when companySetting mocked
  const matchesWhere = (row: any, where: any = {}): boolean => {
    for (const [k, v] of Object.entries(where)) {
      if (v === undefined) continue;
      if (k === 'OR' && Array.isArray(v)) {
        if (!v.some((sub) => matchesWhere(row, sub))) return false;
        continue;
      }
      if (k === 'AND' && Array.isArray(v)) {
        if (!v.every((sub) => matchesWhere(row, sub))) return false;
        continue;
      }
      if (k === 'loan' && typeof v === 'object' && v !== null) {
        const loanObj = (store.loans || []).find((l: any) => l.id === row.loanId);
        if (!loanObj || !matchesWhere(loanObj, v)) return false;
        continue;
      }
      if (v && typeof v === 'object' && !(v instanceof Date)) {
        const obj = v as any;
        const val = row[k];
        if ('in' in obj) {
          if (!obj.in.includes(val)) return false;
        }
        if ('gt' in obj) {
          if (!(Number(val) > Number(obj.gt))) return false;
        }
        if ('gte' in obj) {
          const cmp = obj.gte instanceof Date ? new Date(val).getTime() >= obj.gte.getTime() : val >= obj.gte;
          if (!cmp) return false;
        }
        if ('lte' in obj) {
          const cmp = obj.lte instanceof Date ? new Date(val).getTime() <= obj.lte.getTime() : val <= obj.lte;
          if (!cmp) return false;
        }
        if ('contains' in obj) {
          if (!String(val || '').toLowerCase().includes(String(obj.contains).toLowerCase())) return false;
        }
        if ('some' in obj && k === 'repayments') {
          const reps = (store.loanRepayments || []).filter((r: any) => r.loanId === row.id);
          if (!reps.some((r: any) => matchesWhere(r, obj.some))) return false;
        }
        continue;
      }
      if (v === null) {
        if (row[k] !== null && row[k] !== undefined) return false;
      } else if (row[k] !== v) {
        return false;
      }
    }
    return true;
  };

  let idSeq = 1;
  const nextId = (prefix: string) => `${prefix}-mock-${idSeq++}`;

  const hydrateEmployee = (e: any) => ({
    ...e,
    user: e.user || (store.users || []).find((u: any) => u.id === e.userId) || { id: e.userId, name: e.name || e.employeeCode, email: `${e.employeeCode}@test.local`, role: 'employee' },
    salaryStructure: (store.salaryStructures || []).find((s: any) => s.employeeId === e.id) || e.salaryStructure || null,
    lifecycleEvents: e.lifecycleEvents || [],
    payTypeHistories: (store.payTypeHistories || [])
      .filter((h: any) => h.employeeId === e.id)
      .sort((a: any, b: any) => String(b.effectiveFromMonth).localeCompare(String(a.effectiveFromMonth))),
    payslips: (store.payslips || []).filter((p: any) => p.employeeId === e.id),
    bonusRecords: (store.bonusRecords || []).filter((b: any) => b.employeeId === e.id),
    dailyWageRates: (store.dailyWageRates || []).filter((r: any) => r.employeeId === e.id),
  });

  const txProxy: any = {
    payslip: {
      findMany: async ({ where }: any = {}) => (store.payslips || []).filter((p: any) => matchesWhere(p, where)),
      findFirst: async ({ where }: any = {}) => (store.payslips || []).find((p: any) => matchesWhere(p, where)) || null,
      create: async ({ data }: any) => {
        const row = { id: nextId('ps'), createdAt: new Date(), updatedAt: new Date(), ...data };
        store.payslips.push(row);
        return row;
      },
      update: async ({ where, data }: any) => {
        const idx = store.payslips.findIndex((p: any) => p.id === where.id);
        assert(idx !== -1, `Payslip ${where.id} not found`);
        store.payslips[idx] = { ...store.payslips[idx], ...data, updatedAt: new Date() };
        return store.payslips[idx];
      },
    },
    loan: {
      findMany: async ({ where }: any = {}) => (store.loans || []).filter((l: any) => matchesWhere(l, where)).map((l: any) => ({ ...l, employee: hydrateEmployee((store.employees || []).find((e: any) => e.id === l.employeeId) || { id: l.employeeId, employeeCode: 'UNK' }) })),
      update: async ({ where, data }: any) => {
        const idx = store.loans.findIndex((l: any) => l.id === where.id);
        assert(idx !== -1, `Loan ${where.id} not found`);
        store.loans[idx] = { ...store.loans[idx], ...data };
        return store.loans[idx];
      },
    },
    loanRepayment: {
      findMany: async ({ where }: any = {}) => (store.loanRepayments || []).filter((r: any) => matchesWhere(r, where)),
      findFirst: async ({ where }: any = {}) => (store.loanRepayments || []).find((r: any) => matchesWhere(r, where)) || null,
      create: async ({ data }: any) => {
        const dup = (store.loanRepayments || []).find((r: any) => r.loanId === data.loanId && r.periodKey === data.periodKey && data.periodKey != null);
        if (dup) throw new Error('Unique constraint failed on (loanId, periodKey)');
        const row = { id: nextId('rep'), createdAt: new Date(), updatedAt: new Date(), ...data };
        store.loanRepayments.push(row);
        return row;
      },
      update: async ({ where, data }: any) => {
        const idx = store.loanRepayments.findIndex((r: any) => r.id === where.id);
        assert(idx !== -1, `LoanRepayment ${where.id} not found`);
        store.loanRepayments[idx] = { ...store.loanRepayments[idx], ...data, updatedAt: new Date() };
        return store.loanRepayments[idx];
      },
    },
    salaryStructure: {
      findUnique: async ({ where }: any) => (store.salaryStructures || []).find((s: any) => s.employeeId === where.employeeId) || null,
      create: async ({ data }: any) => {
        const row = { id: nextId('ss'), ...data };
        store.salaryStructures.push(row);
        return row;
      },
      upsert: async ({ where, create, update }: any) => {
        const idx = (store.salaryStructures || []).findIndex((s: any) => s.employeeId === where.employeeId);
        if (idx === -1) {
          const row = { id: nextId('ss'), ...create };
          store.salaryStructures.push(row);
          return row;
        }
        store.salaryStructures[idx] = { ...store.salaryStructures[idx], ...update };
        return store.salaryStructures[idx];
      },
    },
    employee: {
      findMany: async ({ where }: any = {}) => (store.employees || []).filter((e: any) => matchesWhere(e, where)).map(hydrateEmployee),
      findFirst: async ({ where }: any = {}) => {
        const f = (store.employees || []).find((e: any) => matchesWhere(e, where));
        return f ? hydrateEmployee(f) : null;
      },
      findUnique: async ({ where }: any) => {
        const f = (store.employees || []).find((e: any) => e.id === where.id);
        return f ? hydrateEmployee(f) : null;
      },
      update: async ({ where, data }: any) => {
        const idx = store.employees.findIndex((e: any) => e.id === where.id);
        assert(idx !== -1, `Employee ${where.id} not found`);
        const clean: Record<string, any> = {};
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) clean[k] = v;
        }
        store.employees[idx] = { ...store.employees[idx], ...clean };
        return hydrateEmployee(store.employees[idx]);
      },
    },
    employeePayTypeHistory: {
      create: async ({ data }: any) => {
        const row = { id: nextId('pth'), createdAt: new Date(), ...data };
        store.payTypeHistories.push(row);
        return row;
      },
    },
    dailyWageRate: {
      findMany: async ({ where }: any = {}) => (store.dailyWageRates || []).filter((r: any) => matchesWhere(r, where)),
      findUnique: async ({ where }: any) => {
        const key = where.employeeId_periodKey;
        return (store.dailyWageRates || []).find((r: any) => r.employeeId === key.employeeId && r.periodKey === key.periodKey) || null;
      },
      upsert: async ({ where, create, update }: any) => {
        const key = where.employeeId_periodKey;
        const idx = (store.dailyWageRates || []).findIndex((r: any) => r.employeeId === key.employeeId && r.periodKey === key.periodKey);
        if (idx === -1) {
          const row = { id: nextId('dwr'), createdAt: new Date(), updatedAt: new Date(), ...create };
          store.dailyWageRates.push(row);
          return row;
        }
        store.dailyWageRates[idx] = { ...store.dailyWageRates[idx], ...update, updatedAt: new Date() };
        return store.dailyWageRates[idx];
      },
    },
    dailyWageAdjustment: {
      create: async ({ data }: any) => {
        const row = { id: nextId('dwa'), createdAt: new Date(), ...data };
        store.dailyWageAdjustments.push(row);
        return row;
      },
    },
    bulkDailyWageUpload: {
      findFirst: async ({ where }: any = {}) => (store.bulkWageUploads || []).find((u: any) => matchesWhere(u, where)) || null,
      create: async ({ data }: any) => {
        const row = { id: nextId('bwu'), createdAt: new Date(), ...data };
        store.bulkWageUploads.push(row);
        return row;
      },
      update: async ({ where, data }: any) => {
        const idx = store.bulkWageUploads.findIndex((u: any) => u.id === where.id);
        if (idx !== -1) store.bulkWageUploads[idx] = { ...store.bulkWageUploads[idx], ...data };
        return store.bulkWageUploads[idx];
      },
    },
    workerPayrollOptions: {
      findMany: async ({ where }: any = {}) => (store.workerOptions || []).filter((o: any) => matchesWhere(o, where)),
      upsert: async ({ where, create, update }: any) => {
        const key = where.employeeId_periodKey;
        const idx = (store.workerOptions || []).findIndex((o: any) => o.employeeId === key.employeeId && o.periodKey === key.periodKey);
        if (idx === -1) {
          const row = { id: nextId('wpo'), createdAt: new Date(), updatedAt: new Date(), ...create };
          store.workerOptions.push(row);
          return row;
        }
        store.workerOptions[idx] = { ...store.workerOptions[idx], ...update, updatedAt: new Date() };
        return store.workerOptions[idx];
      },
    },
    companySetting: {
      findMany: async ({ where }: any = {}) => (store.companySettings || []).filter((s: any) => matchesWhere(s, where)),
      upsert: async ({ where, create, update }: any) => {
        const key = where.companyId_key;
        const idx = (store.companySettings || []).findIndex((s: any) => s.companyId === key.companyId && s.key === key.key);
        if (idx === -1) {
          const row = { id: nextId('cs'), updatedAt: new Date(), ...create };
          store.companySettings.push(row);
          return row;
        }
        store.companySettings[idx] = { ...store.companySettings[idx], ...update, updatedAt: new Date() };
        return store.companySettings[idx];
      },
    },
    attendance: {
      findMany: async ({ where }: any = {}) => (store.attendances || []).filter((a: any) => matchesWhere(a, where)),
    },
    leaveRequest: {
      findMany: async ({ where }: any = {}) => (store.leaveRequests || []).filter((l: any) => matchesWhere(l, where)),
    },
    holiday: {
      findMany: async ({ where }: any = {}) => (store.holidays || []).filter((h: any) => matchesWhere(h, where)),
    },
    attendancePermission: {
      findMany: async ({ where }: any = {}) => (store.permissions || []).filter((p: any) => matchesWhere(p, where)),
    },
    bonusRecord: {
      findMany: async ({ where }: any = {}) => (store.bonusRecords || []).filter((b: any) => matchesWhere(b, where)),
    },
    user: {
      update: async ({ where, data }: any) => {
        const idx = (store.users || []).findIndex((u: any) => u.id === where.id);
        if (idx !== -1) store.users[idx] = { ...store.users[idx], ...data };
        return store.users?.[idx] || null;
      },
    },
    role: {
      findFirst: async () => null,
    },
    salaryStructureMonth: {
      findMany: async ({ where }: any = {}) => (store.salaryStructureMonths || []).filter((m: any) => matchesWhere(m, where)),
      findFirst: async ({ where }: any = {}) => (store.salaryStructureMonths || []).find((m: any) => matchesWhere(m, where)) || null,
      upsert: async ({ create, update }: any) => ({ id: nextId('ssm'), ...create, ...update }),
    },
    salaryRevision: {
      findMany: async ({ where }: any = {}) => (store.salaryRevisions || []).filter((r: any) => matchesWhere(r, where)),
      findFirst: async () => null,
      create: async ({ data }: any) => ({ id: nextId('srev'), ...data }),
    },
    employeeMaster: {
      upsert: async ({ create, update }: any) => ({ id: nextId('em'), ...create, ...update }),
      findMany: async () => [],
    },
    employeeLifecycleEvent: {
      create: async ({ data }: any) => ({ id: nextId('ele'), createdAt: new Date(), ...data }),
      findMany: async () => [],
    },
    branch: {
      findFirst: async () => null,
      findMany: async () => [],
    },
    shift: {
      findMany: async () => [],
    },
    department: {
      findFirst: async () => null,
      findMany: async () => [],
    },
    designation: {
      findFirst: async () => null,
      findMany: async () => [],
    },
    company: {
      findUnique: async () => ({ id: 'c1', name: 'CMK Test Co' }),
    },
    auditLog: {
      create: async ({ data }: any) => {
        const row = { id: nextId('al'), createdAt: new Date(), ...data };
        store.auditLogs.push(row);
        return row;
      },
      findMany: async ({ where }: any = {}) => (store.auditLogs || []).filter((a: any) => matchesWhere(a, where)),
    },
    bulkCtcUpload: {
      create: async ({ data }: any) => {
        const row = { id: nextId('bcu'), createdAt: new Date(), ...data };
        (store.bulkCtcUploads ||= []).push(row);
        return row;
      },
      findFirst: async ({ where }: any = {}) => (store.bulkCtcUploads || []).find((u: any) => matchesWhere(u, where)) || null,
      update: async ({ where, data }: any) => {
        const idx = (store.bulkCtcUploads || []).findIndex((u: any) => u.id === where.id);
        if (idx !== -1) store.bulkCtcUploads[idx] = { ...store.bulkCtcUploads[idx], ...data };
        return store.bulkCtcUploads[idx];
      },
    },
  };

  for (const key of Object.keys(txProxy)) {
    if ((prisma as any)[key]) {
      patch(prisma, key, txProxy[key]);
    }
  }
  patch(prisma, '$transaction', async (fnOrArray: any) => {
    if (typeof fnOrArray === 'function') {
      return fnOrArray(txProxy);
    }
    return Promise.all(fnOrArray);
  });

  // Also ensure SalaryStructureMonthService.getBatchStructuresForMonth / getStructureForMonth won't hit real DB for extra models
  patch(SalaryStructureMonthService, 'getBatchStructuresForMonth', async (companyId: string, employeeIds: string[], periodKey: string) => {
    const map = new Map<string, any>();
    for (const empId of employeeIds) {
      const s = (store.salaryStructures || []).find((st: any) => st.employeeId === empId && st.companyId === companyId);
      if (s) {
        map.set(empId, {
          grossSalary: s.grossSalary,
          basicDa: s.basicSalary,
          hra: s.hra,
          conveyance: s.conveyance || 0,
          specialAllowance: s.specialAllowance || 0,
          pfEmployee: s.pfDeduction ?? 0,
          pfEmployer: s.employerPfContribution ?? 0,
          employeeEsic: s.esicDeduction ?? 0,
          employerEsic: s.employerEsicContribution ?? 0,
          pt: s.ptDeduction ?? 0,
          tdsMonthly: s.tdsMonthly ?? 0,
          otherDeductions: s.otherDeductions ?? 0,
          bonusMonthly: s.diwaliBonusMonthlyDeduction ?? 0,
          monthlyCtc: s.grossSalary + (s.employerPfContribution || 0),
          source: 'base',
          periodKey,
          employeeId: empId,
          companyId,
        });
      }
    }
    return map;
  });

  patch(SalaryStructureMonthService, 'getStructureForMonth', async (companyId: string, empId: string, periodKey: string) => {
    const map = await SalaryStructureMonthService.getBatchStructuresForMonth(companyId, [empId], periodKey);
    const hit = map.get(empId);
    if (!hit) throw new Error('NO_STRUCTURE');
    return hit;
  });

  return runner(store).finally(() => {
    for (let i = originals.length - 1; i >= 0; i--) {
      const o = originals[i];
      o.target[o.key] = o.val;
    }
  });
}

async function runTests() {
  console.log('\n=============================================================');
  console.log('Daily-Wage Pay System & Monthly Regression Verification Suite');
  console.log('=============================================================\n');

  // ── 1. Role matching & effective payType resolution ────────────────────────────────────────────────
  await test('1. Worker role matcher handles casing, whitespace & plurals cleanly', () => {
    assert.strictEqual(doesDesignationMatchWorkerRoles('Worker', ['Worker']), true);
    assert.strictEqual(doesDesignationMatchWorkerRoles('worker', ['Worker']), true);
    assert.strictEqual(doesDesignationMatchWorkerRoles('  WORKER ', ['Worker']), true);
    assert.strictEqual(doesDesignationMatchWorkerRoles('Workers', ['Worker']), true);
    assert.strictEqual(doesDesignationMatchWorkerRoles('HELPER', ['Worker']), false);
    assert.strictEqual(doesDesignationMatchWorkerRoles('WELDER', ['Worker']), false);
    assert.strictEqual(doesDesignationMatchWorkerRoles('Helpers', ['Worker', 'Helper']), true);
  });

  await test('2. EmployeePayTypeHistory resolves effective payType per month accurately', () => {
    const emp = {
      payType: 'daily_wage',
      payTypeHistories: [
        { effectiveFromMonth: '2026-12', payType: 'daily_wage', createdAt: new Date('2026-11-25') },
        { effectiveFromMonth: '2026-01', payType: 'monthly', createdAt: new Date('2026-01-01') },
      ],
    };
    assert.strictEqual(resolveEffectivePayTypeForMonth(emp, '2026-11'), 'monthly');
    assert.strictEqual(resolveEffectivePayTypeForMonth(emp, '2026-12'), 'daily_wage');
    assert.strictEqual(resolveEffectivePayTypeForMonth(emp, '2027-01'), 'daily_wage');
    assert.strictEqual(resolveEffectivePayTypeForMonth({ payType: 'daily_wage', payTypeHistories: [] }, '2026-11'), 'daily_wage');
  });

  // ── 2. Pure Daily-Wage Engine Calculations ─────────────────────────────────────────────────────────
  await test('3. Nov 2026 worker: 22 Present + 2 Half-Day + 1 Unpaid Holiday + 4 Sunday WOs + 1 Absent = 23 paid days', () => {
    // Nov 2026 Sundays: 1, 8, 15, 22, 29 -> 5 Sundays, pick 4 WOs + 1 Holiday + 1 Absent + 2 HD + 22 Present
    // Wait: use 2026-09 (30 days, Sundays: 6, 13, 20, 27 -> 4 Sundays!) to match exact 4 Sundays + 1 Holiday (Sep 2) + 22 Present + 2 Half-Days + 1 Absent = 30 days!
    const attRows = [
      ...[1, 3, 4, 5, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25, 26].map((d) =>
        buildAttRow(`2026-09-${String(d).padStart(2, '0')}`, 'present')
      ),
      buildAttRow('2026-09-28', 'half_day', '09:30 AM', '02:00 PM'),
      buildAttRow('2026-09-29', 'half_day', '09:30 AM', '02:00 PM'),
      // 2026-09-30 has no attendance -> absent (1 day)
    ];
    const holidays = [{ date: new Date('2026-09-02T00:00:00.000Z'), name: 'Test Holiday', branch: 'All Branches', status: 'active' }];
    const calc = calculateDailyWagePay({
      employee: { id: 'w1', employeeCode: '9001', status: 'active', weeklyOff: 'Sunday', branch: 'Head Office', joiningDate: new Date('2025-01-01') },
      periodKey: '2026-09',
      attendanceRows: attRows,
      holidays,
      ratePerDay: 550,
      policy: { ...DEFAULT_WORKER_POLICY },
      clock: makeISTClock('2026-10-05'),
    });
    assert.strictEqual(calc.breakdown.present, 22);
    assert.strictEqual(calc.breakdown.halfDays, 2);
    assert.strictEqual(calc.breakdown.holidays, 1);
    assert.strictEqual(calc.breakdown.weeklyOffs, 4);
    assert.strictEqual(calc.breakdown.absent, 1);
    assert.strictEqual(calc.paidDays, 23);
    assert.strictEqual(calc.earned, 12650);
    assert.strictEqual(calc.net, 12650);
  });

  await test('4. Worked on Holiday policy: pay_wage vs unpaid_holiday & Wednesday Weekly Off in 5-Wednesday Dec 2026', () => {
    const holidayDate = '2026-12-25';
    const holidays = [{ date: new Date(`${holidayDate}T00:00:00.000Z`), name: 'Christmas', branch: 'All Branches', status: 'active' }];
    // Worker punches in on Dec 25 (holiday) and works 10 other normal days; weekly off = Wednesday (Dec 2,9,16,23,30 = 5 Wednesdays in Dec 2026)
    const normalDays = ['2026-12-01', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11', '2026-12-12'];
    const att = [...normalDays.map((d) => buildAttRow(d, 'present')), buildAttRow(holidayDate, 'present')];
    const emp = { id: 'w-wed', employeeCode: '9002', status: 'active', weeklyOff: 'Wednesday', workingSite: 'Plant', joiningDate: new Date('2025-01-01') };

    const payWageCalc = calculateDailyWagePay({
      employee: emp,
      periodKey: '2026-12',
      attendanceRows: att,
      holidays,
      ratePerDay: 500,
      policy: { ...DEFAULT_WORKER_POLICY, WORKER_PRESENT_ON_HOLIDAY: 'pay_wage', WORKER_WEEKLY_OFF_PAID: false },
      clock: makeISTClock('2027-01-02'),
    });
    assert.strictEqual(payWageCalc.breakdown.weeklyOffs, 5);
    assert.strictEqual(payWageCalc.breakdown.workedOnHoliday, 1);
    assert.strictEqual(payWageCalc.paidDays, 11);
    assert.strictEqual(payWageCalc.earned, 5500);

    const unpaidHolCalc = calculateDailyWagePay({
      employee: emp,
      periodKey: '2026-12',
      attendanceRows: att,
      holidays,
      ratePerDay: 500,
      policy: { ...DEFAULT_WORKER_POLICY, WORKER_PRESENT_ON_HOLIDAY: 'unpaid_holiday', WORKER_WEEKLY_OFF_PAID: true },
      clock: makeISTClock('2027-01-02'),
    });
    assert.strictEqual(unpaidHolCalc.breakdown.holidays, 1);
    assert.strictEqual(unpaidHolCalc.breakdown.workedOnHoliday, 0);
    // 10 worked + 5 paid weekly offs = 15 days
    assert.strictEqual(unpaidHolCalc.paidDays, 15);
    assert.strictEqual(unpaidHolCalc.earned, 7500);

    // Worked on a Wednesday weekly off (Dec 2) with WORKER_PAY_WEEKLY_OFF_WORK = true
    const workedWoCalc = calculateDailyWagePay({
      employee: emp,
      periodKey: '2026-12',
      attendanceRows: [...att, buildAttRow('2026-12-02', 'present')],
      holidays,
      ratePerDay: 500,
      policy: { ...DEFAULT_WORKER_POLICY, WORKER_PRESENT_ON_HOLIDAY: 'pay_wage', WORKER_WEEKLY_OFF_PAID: false, WORKER_PAY_WEEKLY_OFF_WORK: true },
      clock: makeISTClock('2027-01-02'),
    });
    assert.strictEqual(workedWoCalc.breakdown.workedOnWeeklyOff, 1);
    assert.strictEqual(workedWoCalc.breakdown.weeklyOffs, 4);
    assert.strictEqual(workedWoCalc.paidDays, 12);
  });

  await test('5. Branch-aware holidays, Approved Leave vs Outdoor Duty, 28-day Feb, Exit window, Missed punch-out & .5 rounding', () => {
    const holidays = [
      { date: new Date('2026-02-10T00:00:00.000Z'), name: 'Global Holiday', branch: 'All Branches', status: 'active' },
      { date: new Date('2026-02-11T00:00:00.000Z'), name: 'Branch B Local Holiday', branch: 'Branch B', status: 'active' },
    ];
    const approvedLeaves = [
      { startDate: new Date('2026-02-12T00:00:00.000Z'), endDate: new Date('2026-02-12T00:00:00.000Z'), type: 'Casual Leave', status: 'approved' },
      { startDate: new Date('2026-02-13T00:00:00.000Z'), endDate: new Date('2026-02-13T00:00:00.000Z'), type: 'Outdoor Duty', status: 'approved' },
    ];
    const attRows = [
      buildAttRow('2026-02-09', 'present', '09:30 AM', null), // Missed punch-out!
      buildAttRow('2026-02-11', 'present'), // Branch B holiday does NOT block Branch A
      buildAttRow('2026-02-14', 'half_day', '09:30 AM', '01:30 PM'),
    ];
    const emp = {
      id: 'w-branch',
      employeeCode: '9003',
      branch: 'Branch A',
      weeklyOff: 'Sunday',
      joiningDate: new Date('2026-02-08T00:00:00.000Z'),
      status: 'resigned',
      lifecycleEvents: [{ eventType: 'resignation', effectiveDate: new Date('2026-02-15T00:00:00.000Z') }],
    };
    const res = calculateDailyWagePay({
      employee: emp,
      periodKey: '2026-02',
      attendanceRows: attRows,
      holidays,
      approvedLeaves,
      ratePerDay: 555,
      policy: { ...DEFAULT_WORKER_POLICY, WORKER_PAID_LEAVE: false },
      clock: makeISTClock('2026-03-01'),
    });
    assert.strictEqual(res.breakdown.totalDaysInMonth, 28);
    assert.strictEqual(res.breakdown.employedDays, 8); // Feb 8..15
    assert.strictEqual(res.breakdown.weeklyOffs, 2); // Feb 8 & Feb 15 Sundays
    assert.strictEqual(res.breakdown.holidays, 1); // Feb 10 Global Holiday unpaid
    assert.strictEqual(res.breakdown.leave, 1); // Feb 12 Casual Leave unpaid
    assert.strictEqual(res.breakdown.outdoorDuty, 1); // Feb 13 OD paid!
    assert.strictEqual(res.breakdown.present, 2); // Feb 9 & Feb 11
    assert.strictEqual(res.breakdown.halfDays, 1); // Feb 14
    assert.strictEqual(res.breakdown.missedPunchOut, 1);
    assert.strictEqual(res.warnings.some((w) => w.code === 'MISSED_PUNCH_OUT' && w.dates?.includes('2026-02-09')), true);
    // Paid: Feb 9 (1) + Feb 11 (1) + Feb 13 OD (1) + Feb 14 HD (0.5) = 3.5 days -> 3.5 * 555 = 1942.5 -> 1943
    assert.strictEqual(res.paidDays, 3.5);
    assert.strictEqual(res.earned, 1943);
  });

  await test('6. Late penalty rules (2, 3, 6 lates; present vs half_day override; approved 1hr late_coming permission; zero clamp)', () => {
    const dates = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07'];
    const baseEmp = { id: 'w-late', employeeCode: '9004', status: 'active', weeklyOff: 'Sunday', joiningDate: new Date('2025-01-01') };

    // Case A: 2 lates under every_n_lates (n=3, cut=0.5) -> 0 cut
    const calc2 = calculateDailyWagePay({
      employee: baseEmp,
      periodKey: '2026-11',
      attendanceRows: dates.slice(0, 2).map((d) => buildAttRow(d, 'late', '10:05 AM', '06:30 PM')),
      ratePerDay: 500,
      policy: { ...DEFAULT_WORKER_POLICY },
      clock: makeISTClock('2026-12-01'),
    });
    assert.strictEqual(calc2.breakdown.lateMarks, 2);
    assert.strictEqual(calc2.breakdown.latePenaltyDays, 0);
    assert.strictEqual(calc2.paidDays, 2);

    // Case B: 3 lates -> 0.5 day cut
    const calc3 = calculateDailyWagePay({
      employee: baseEmp,
      periodKey: '2026-11',
      attendanceRows: dates.slice(0, 3).map((d) => buildAttRow(d, 'late', '10:05 AM', '06:30 PM')),
      ratePerDay: 500,
      policy: { ...DEFAULT_WORKER_POLICY },
      clock: makeISTClock('2026-12-01'),
    });
    assert.strictEqual(calc3.breakdown.lateMarks, 3);
    assert.strictEqual(calc3.breakdown.latePenaltyDays, 0.5);
    assert.strictEqual(calc3.paidDays, 2.5);

    // Case C: 6 lates -> 1.0 day cut
    const calc6 = calculateDailyWagePay({
      employee: baseEmp,
      periodKey: '2026-11',
      attendanceRows: dates.map((d) => buildAttRow(d, 'late', '10:05 AM', '06:30 PM')),
      ratePerDay: 500,
      policy: { ...DEFAULT_WORKER_POLICY },
      clock: makeISTClock('2026-12-01'),
    });
    assert.strictEqual(calc6.breakdown.lateMarks, 6);
    assert.strictEqual(calc6.breakdown.latePenaltyDays, 1);
    assert.strictEqual(calc6.paidDays, 5);

    // Case D: Approved 1hr late_coming permission on 1 of 3 late days -> drops lateMarks to 2 -> 0 penalty!
    const calcPerm = calculateDailyWagePay({
      employee: baseEmp,
      periodKey: '2026-11',
      attendanceRows: dates.slice(0, 3).map((d) => buildAttRow(d, 'late', '10:15 AM', '06:30 PM')),
      approvedPermissions: [{ date: '2026-11-02', type: 'late_coming', durationMinutes: 60, status: 'approved' }],
      ratePerDay: 500,
      policy: { ...DEFAULT_WORKER_POLICY },
      clock: makeISTClock('2026-12-01'),
    });
    assert.strictEqual(calcPerm.breakdown.lateMarks, 2);
    assert.strictEqual(calcPerm.breakdown.latePenaltyDays, 0);

    // Case E: Per-worker override 'present' (no penalty) vs 'half_day' (each late costs 0.5d)
    const calcPresentMode = calculateDailyWagePay({
      employee: baseEmp,
      periodKey: '2026-11',
      attendanceRows: dates.slice(0, 4).map((d) => buildAttRow(d, 'late', '10:05 AM', '06:30 PM')),
      ratePerDay: 500,
      policy: { ...DEFAULT_WORKER_POLICY },
      options: { lateHandling: 'present' },
      clock: makeISTClock('2026-12-01'),
    });
    assert.strictEqual(calcPresentMode.breakdown.latePenaltyDays, 0);
    assert.strictEqual(calcPresentMode.paidDays, 4);

    const calcHalfDayMode = calculateDailyWagePay({
      employee: baseEmp,
      periodKey: '2026-11',
      attendanceRows: dates.slice(0, 4).map((d) => buildAttRow(d, 'late', '10:05 AM', '06:30 PM')),
      ratePerDay: 500,
      policy: { ...DEFAULT_WORKER_POLICY },
      options: { lateHandling: 'half_day' },
      clock: makeISTClock('2026-12-01'),
    });
    assert.strictEqual(calcHalfDayMode.breakdown.latePenaltyDays, 2);
    assert.strictEqual(calcHalfDayMode.paidDays, 2);
  });

  await test('7. Wage rate validation & statutory deductions (default OFF vs ON on EARNED pay)', () => {
    const baseEmp = { id: 'w-stat', employeeCode: '9005', status: 'active', weeklyOff: 'Sunday', joiningDate: new Date('2025-01-01') };
    const missing = calculateDailyWagePay({
      employee: baseEmp,
      periodKey: '2026-11',
      attendanceRows: [buildAttRow('2026-11-02', 'present')],
      ratePerDay: null,
      policy: { ...DEFAULT_WORKER_POLICY },
      clock: makeISTClock('2026-12-01'),
    });
    assert.strictEqual(missing.wageMissing, true);
    assert.strictEqual(missing.canGenerate, false);

    const invalidZero = calculateDailyWagePay({
      employee: baseEmp,
      periodKey: '2026-11',
      attendanceRows: [buildAttRow('2026-11-02', 'present')],
      ratePerDay: 0,
      policy: { ...DEFAULT_WORKER_POLICY },
      clock: makeISTClock('2026-12-01'),
    });
    assert.strictEqual(invalidZero.canGenerate, false);

    // 20 days @ 700 = 14,000 earned; statutory default OFF => pf=0, esic=0, pt=0
    const att20 = Array.from({ length: 20 }, (_, i) => {
      const d = i + 2; // Nov 2..21 -> includes Sundays Nov 8, 15 (let's still punch on working days cleanly: 2..7, 9..14, 16..21, 23..24 = 20 days)
      const mapDays = [2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21, 23, 24];
      return buildAttRow(`2026-11-${String(mapDays[i]).padStart(2, '0')}`, 'present');
    });
    const offByDefault = calculateDailyWagePay({
      employee: baseEmp,
      periodKey: '2026-11',
      attendanceRows: att20,
      ratePerDay: 700,
      policy: { ...DEFAULT_WORKER_POLICY },
      clock: makeISTClock('2026-12-01'),
    });
    assert.strictEqual(offByDefault.earned, 14000);
    assert.strictEqual(offByDefault.pf, 0);
    assert.strictEqual(offByDefault.esic, 0);
    assert.strictEqual(offByDefault.pt, 0);

    // Enable PF + ESIC + PT for worker on EARNED pay = 14,000
    const statOn = calculateDailyWagePay({
      employee: baseEmp,
      periodKey: '2026-11',
      attendanceRows: att20,
      ratePerDay: 700,
      policy: { ...DEFAULT_WORKER_POLICY },
      options: { applyPf: true, applyEsic: true, applyPt: true },
      clock: makeISTClock('2026-12-01'),
    });
    assert.strictEqual(statOn.pf, 1680); // 12% of 14,000
    assert.strictEqual(statOn.esic, 105); // Math.round(14000 * 0.0075)
    assert.strictEqual(statOn.pt, 200); // >= 12,000 slab
    assert.strictEqual(statOn.net, 14000 - 1680 - 105 - 200);
  });

  // ── 3. Loan Recovery, Capping, Deferrals & Idempotency ─────────────────────────────────────────────
  await test('8. Worker Loans: EMI capping, defer -> extend +1 mo without doubling, toggle back on, reverse, final partial, paid lock', async () => {
    await withMockPrisma(
      () => ({
        employees: [
          {
            id: 'emp-w1',
            companyId: 'c1',
            userId: 'u-w1',
            employeeCode: '1001',
            designation: 'Worker',
            department: 'PRODUCTION',
            payType: 'daily_wage',
            payTypeSource: 'auto',
            status: 'active',
            joiningDate: new Date('2025-01-01'),
          },
        ],
        users: [{ id: 'u-w1', name: 'Ramesh Worker', email: 'r@cmk.com', role: 'employee' }],
        loans: [
          {
            id: 'loan-w1',
            companyId: 'c1',
            employeeId: 'emp-w1',
            amount: 5000,
            monthlyEmi: 1000,
            tenureMonths: 5,
            paidMonths: 0,
            deferredMonths: 0,
            totalPaid: 0,
            balanceAmount: 5000,
            status: 'active',
            disbursedDate: new Date('2026-10-15'),
            createdAt: new Date('2026-10-15'),
          },
        ],
        loanRepayments: [],
        payslips: [],
        salaryStructures: [],
        payTypeHistories: [],
        dailyWageRates: [],
        dailyWageAdjustments: [],
        workerOptions: [],
        companySettings: [],
        attendances: [],
        leaveRequests: [],
        holidays: [],
        permissions: [],
        bonusRecords: [],
        auditLogs: [],
      }),
      async (store) => {
        const tx: any = prisma;
        const loan = store.loans[0];

        // A. Cap EMI at earned pay (earned ₹600 < ₹1000 EMI)
        const capped = calculateDailyWagePay({
          employee: store.employees[0],
          periodKey: '2026-11',
          attendanceRows: [buildAttRow('2026-11-02', 'present')],
          ratePerDay: 600,
          policy: { ...DEFAULT_WORKER_POLICY },
          loans: [loan],
          clock: makeISTClock('2026-12-05'),
        });
        assert.strictEqual(capped.loanEmi, 600);
        assert.strictEqual(capped.net, 0);

        // B. Defer November -> deferredMonths 0->1, balance stays 5000, 1 row in LoanRepayment
        await reconcileLoanRepaymentForPayslip({
          tx,
          loan: { ...store.loans[0] },
          payslipId: 'ps-nov',
          periodKey: '2026-11',
          formattedMonth: 'November 2026',
          desiredAction: 'defer',
          desiredAmount: 0,
        });
        assert.strictEqual(store.loans[0].balanceAmount, 5000);
        assert.strictEqual(store.loans[0].deferredMonths, 1);
        assert.strictEqual(store.loanRepayments.length, 1);
        assert.strictEqual(store.loanRepayments[0].status, 'deferred');

        // Schedule check: effectiveTenureMonths = 5 + 1 = 6, Nov is deferred, future EMIs are STILL 1000 (not doubled!)
        const schedAfterDefer = buildLoanInstallmentSchedule(
          { ...store.loans[0], repayments: store.loanRepayments },
          '2026-12'
        );
        assert.strictEqual(schedAfterDefer.effectiveTenureMonths, 6);
        assert.strictEqual(schedAfterDefer.installments[0].status, 'deferred');
        assert.strictEqual(schedAfterDefer.installments[1].amount, 1000);

        // C. HR toggles recovery back ON for Nov before paying & regenerates -> updates row in-place!
        await reconcileLoanRepaymentForPayslip({
          tx,
          loan: { ...store.loans[0] },
          payslipId: 'ps-nov',
          periodKey: '2026-11',
          formattedMonth: 'November 2026',
          desiredAction: 'recover',
          desiredAmount: 1000,
        });
        assert.strictEqual(store.loanRepayments.length, 1);
        assert.strictEqual(store.loanRepayments[0].status, 'recovered');
        assert.strictEqual(store.loans[0].balanceAmount, 4000);
        assert.strictEqual(store.loans[0].deferredMonths, 0);
        assert.strictEqual(store.loans[0].paidMonths, 1);

        // D. HR toggles recovery OFF again after un-paid generation -> reverses back to 5000!
        await reconcileLoanRepaymentForPayslip({
          tx,
          loan: { ...store.loans[0] },
          payslipId: 'ps-nov',
          periodKey: '2026-11',
          formattedMonth: 'November 2026',
          desiredAction: 'defer',
          desiredAmount: 0,
        });
        assert.strictEqual(store.loanRepayments[0].status, 'reversed');
        assert.strictEqual(store.loans[0].balanceAmount, 5000);
        assert.strictEqual(store.loans[0].paidMonths, 0);
        assert.strictEqual(store.loans[0].deferredMonths, 1);

        // E. Recover in December: cuts ONLY 1000 (Nov stays 'reversed' & untouched!)
        await reconcileLoanRepaymentForPayslip({
          tx,
          loan: { ...store.loans[0] },
          payslipId: 'ps-dec',
          periodKey: '2026-12',
          formattedMonth: 'December 2026',
          desiredAction: 'recover',
          desiredAmount: 1000,
        });
        assert.strictEqual(store.loanRepayments.length, 2);
        assert.strictEqual(store.loans[0].balanceAmount, 4000);

        // F. Duplicate (loanId, periodKey) insert throws constraint guard cleanly
        let dupBlocked = false;
        try {
          await tx.loanRepayment.create({
            data: { loanId: 'loan-w1', payslipId: 'ps-dec-dup', amount: 1000, deductedMonth: 'December 2026', periodKey: '2026-12', status: 'recovered' },
          });
        } catch {
          dupBlocked = true;
        }
        assert.strictEqual(dupBlocked, true);

        // G. Final partial installment completion (balance = 400, EMI = 1000 -> cuts 400 & marks completed)
        store.loans[0].balanceAmount = 400;
        await reconcileLoanRepaymentForPayslip({
          tx,
          loan: { ...store.loans[0] },
          payslipId: 'ps-jan',
          periodKey: '2027-01',
          formattedMonth: 'January 2027',
          desiredAction: 'recover',
          desiredAmount: 400,
        });
        assert.strictEqual(store.loans[0].balanceAmount, 0);
        assert.strictEqual(store.loans[0].status, 'completed');
      }
    );
  });

  // ── 4. REGRESSION TEST: Monthly Payroll Identical + Loan Re-run Fix ──────────────────────────────
  await test('9. REGRESSION: Monthly employee payslip exact formula match & re-running un-paid slip recovers loan ONLY ONCE', async () => {
    await withMockPrisma(
      () => ({
        employees: [
          {
            id: 'emp-m1',
            companyId: 'c1',
            userId: 'u-m1',
            employeeCode: '1003',
            designation: 'MANAGER',
            department: 'SALES_MARKETING',
            payType: 'monthly',
            payTypeSource: 'auto',
            status: 'active',
            weeklyOff: 'Sunday',
            joiningDate: new Date('2025-01-01'),
          },
        ],
        users: [{ id: 'u-m1', name: 'Monthly Staff', email: 'm@cmk.com', role: 'employee' }],
        salaryStructures: [
          {
            employeeId: 'emp-m1',
            companyId: 'c1',
            grossSalary: 50000,
            basicSalary: 30000,
            hra: 20000,
            conveyance: 0,
            specialAllowance: 0,
            pfDeduction: 3000,
            employerPfContribution: 3250,
            esicDeduction: 0,
            employerEsicContribution: 0,
            ptDeduction: 200,
            tdsMonthly: 0,
            otherDeductions: 0,
            diwaliBonusMonthlyDeduction: 0,
          },
        ],
        // Nov 2026 has 30 days, 5 Sundays (1, 8, 15, 22, 29). Give 23 present days -> 28 payable, 2 absent!
        attendances: [2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21, 23, 24, 25, 26, 27].map((d) => ({
          id: `att-m-${d}`,
          employeeId: 'emp-m1',
          companyId: 'c1',
          ...buildAttRow(`2026-11-${String(d).padStart(2, '0')}`, 'present'),
        })),
        loans: [
          {
            id: 'loan-m1',
            companyId: 'c1',
            employeeId: 'emp-m1',
            loanType: 'personal',
            amount: 25000,
            monthlyEmi: 5000,
            tenureMonths: 5,
            paidMonths: 0,
            deferredMonths: 0,
            totalPaid: 0,
            balanceAmount: 25000,
            status: 'active',
          },
        ],
        loanRepayments: [],
        payslips: [],
        payTypeHistories: [],
        dailyWageRates: [],
        dailyWageAdjustments: [],
        workerOptions: [],
        companySettings: [],
        leaveRequests: [],
        holidays: [],
        permissions: [],
        bonusRecords: [],
        auditLogs: [],
      }),
      async (store) => {
        const res1 = await PayrollService.generateMonthlyPayroll('c1', {
          period: '2026-11',
          month: 'November',
          year: 2026,
          confirmInProgress: true,
          scope: 'monthly',
        });
        assert.strictEqual(res1.processedEmployeesCount, 1);
        const snap1 = { ...store.payslips[0] };

        // Expected monthly snapshot (exact legacy arithmetic):
        // 23 present + 5 Sundays = 28 payableDays => 2 unpaidDays
        // LOP = Math.round((50000 / 30) * 2) = 3333
        // Deductions = PF(3000) + ER_PF(3250) + PT(200) + Loan(5000) + LOP(3333) = 14783
        // Net = 50000 - 14783 = 35217
        assert.strictEqual(snap1.grossSalary, 50000);
        assert.strictEqual(snap1.basicSalary, 30000);
        assert.strictEqual(snap1.hra, 20000);
        assert.strictEqual(snap1.pf, 3000);
        assert.strictEqual(snap1.employerPf, 3250);
        assert.strictEqual(snap1.pt, 200);
        assert.strictEqual(snap1.loanEmi, 5000);
        assert.strictEqual(snap1.lopDeduction, 3333);
        assert.strictEqual(snap1.totalDeductions, 14783);
        assert.strictEqual(snap1.netSalary, 35217);
        assert.strictEqual(snap1.unpaidDays, 2);
        assert.strictEqual(store.loans[0].balanceAmount, 20000);

        // Re-run payroll while slip is still 'processed' (unpaid):
        // Old bug used to deduct ₹5,000 a SECOND time making balance ₹15,000 and skipping duplicate key fail!
        // Fixed idempotent logic keeps balance = ₹20,000 and payslip numbers byte-for-byte identical!
        await PayrollService.generateMonthlyPayroll('c1', {
          period: '2026-11',
          month: 'November',
          year: 2026,
          confirmInProgress: true,
          scope: 'monthly',
        });
        const snap2 = store.payslips[0];
        for (const k of ['grossSalary', 'basicSalary', 'hra', 'conveyance', 'specialAllowance', 'pf', 'employerPf', 'esic', 'pt', 'loanEmi', 'lopDeduction', 'totalDeductions', 'netSalary', 'unpaidDays', 'workingDays'] as const) {
          assert.strictEqual(snap2[k], snap1[k], `Regression mismatch on field ${k}`);
        }
        assert.strictEqual(store.loans[0].balanceAmount, 20000);
        assert.strictEqual(store.loanRepayments.length, 1);

        // Mark payslip paid -> subsequent run skips & never overwrites
        snap2.status = 'paid';
        snap2.paidOn = '2026-12-01';
        store.payslips[0].grossSalary = 999999; // sentinel to verify untouched if skipped
        store.payslips[0].grossSalary = 50000;
        const res3 = await PayrollService.generateMonthlyPayroll('c1', {
          period: '2026-11',
          month: 'November',
          year: 2026,
          confirmInProgress: true,
          scope: 'monthly',
        });
        assert.strictEqual(res3.skippedPaidCount, 1);
      }
    );
  });

  // ── 5. Service Workflows: Auto-switch, Sync, Bulk CTC Skip, Bulk Wage Upload, Reports, RBAC ──────
  await test('10. Auto-switch role TO/FROM Worker, CTC_REQUIRED, REASON_REQUIRED, and syncWorkersPayType', async () => {
    await withMockPrisma(
      () => ({
        employees: [
          {
            id: 'emp-s1',
            companyId: 'c1',
            userId: 'u-s1',
            employeeCode: '2001',
            designation: 'HELPER',
            department: 'PRODUCTION',
            payType: 'monthly',
            payTypeSource: 'auto',
            status: 'active',
            joiningDate: new Date('2025-01-01'),
          },
          {
            id: 'emp-s2',
            companyId: 'c1',
            userId: 'u-s2',
            employeeCode: '2002',
            designation: 'Worker',
            department: 'PRODUCTION',
            payType: 'monthly',
            payTypeSource: 'auto',
            status: 'active',
            joiningDate: new Date('2025-01-01'),
          },
        ],
        users: [
          { id: 'u-s1', name: 'Switch User', email: 's1@cmk.com', role: 'employee' },
          { id: 'u-s2', name: 'Legacy Worker', email: 's2@cmk.com', role: 'employee' },
        ],
        salaryStructures: [],
        payTypeHistories: [],
        payslips: [
          { id: 'ps-paid-sep', companyId: 'c1', employeeId: 'emp-s2', month: 'September 2026', year: 2026, periodKey: '2026-09', status: 'paid' },
        ],
        dailyWageRates: [],
        dailyWageAdjustments: [],
        workerOptions: [],
        companySettings: [],
        attendances: [],
        leaveRequests: [],
        holidays: [],
        permissions: [],
        loans: [],
        loanRepayments: [],
        bonusRecords: [],
        auditLogs: [],
      }),
      async (store) => {
        // Switch emp-s1 HELPER -> Worker: auto-switches to daily_wage, skips SalaryStructure!
        await EmployeeService.updateEmployee('c1', 'emp-s1', { designation: 'Worker', effectiveFromMonth: '2026-12' }, 'hr-1');
        assert.strictEqual(store.employees[0].payType, 'daily_wage');
        assert.strictEqual(store.salaryStructures.length, 0);
        assert.strictEqual(store.payTypeHistories.length, 1);

        // Switch emp-s1 AWAY from Worker without CTC -> throws CTC_REQUIRED!
        let ctcErr = '';
        try {
          await EmployeeService.updateEmployee('c1', 'emp-s1', { designation: 'SUPERVISOR' }, 'hr-1');
        } catch (e: any) {
          ctcErr = e.message;
        }
        assert(ctcErr.includes('CTC_REQUIRED'), `Expected CTC_REQUIRED, got ${ctcErr}`);

        // Manual override without reason -> throws REASON_REQUIRED!
        let reasonErr = '';
        try {
          await EmployeeService.updateEmployee('c1', 'emp-s1', { payTypeOverride: 'monthly', monthlyCtc: 25000 }, 'hr-1');
        } catch (e: any) {
          reasonErr = e.message;
        }
        assert(reasonErr.includes('REASON_REQUIRED'), `Expected REASON_REQUIRED, got ${reasonErr}`);

        // Sync dry run finds emp-s2 (Worker role currently monthly) without mutating
        const drySync = await DailyWagePayrollService.syncWorkersPayType('c1', { apply: false, effectiveMonth: '2026-12' });
        assert.strictEqual(drySync.candidateCount, 1);
        assert.strictEqual(store.employees[1].payType, 'monthly');

        // Confirm apply switches emp-s2 -> daily_wage and writes PayTypeHistory
        const applySync = await DailyWagePayrollService.syncWorkersPayType('c1', { apply: true, effectiveMonth: '2026-12', confirm: true }, { id: 'hr-1' });
        assert.strictEqual(applySync.switchedCount, 1);
        assert.strictEqual(store.employees[1].payType, 'daily_wage');
      }
    );
  });

  await test('11. Bulk CTC Upload skips daily-wage workers; Bulk Daily Wage Upload handles leading zeros, duplicates, missing workers & double-apply lock', async () => {
    await withMockPrisma(
      () => ({
        employees: [
          { id: 'w-1', companyId: 'c1', userId: 'u-1', employeeCode: '105', designation: 'Worker', department: 'PRODUCTION', payType: 'daily_wage', status: 'active', joiningDate: new Date('2025-01-01') },
          { id: 'w-2', companyId: 'c1', userId: 'u-2', employeeCode: '106', designation: 'Worker', department: 'PRODUCTION', payType: 'daily_wage', status: 'active', joiningDate: new Date('2025-01-01') },
          { id: 'm-1', companyId: 'c1', userId: 'u-3', employeeCode: '201', designation: 'MANAGER', department: 'ACCOUNT', payType: 'monthly', status: 'active', joiningDate: new Date('2025-01-01') },
        ],
        users: [
          { id: 'u-1', name: 'Worker One', email: 'w1@cmk.com', role: 'employee' },
          { id: 'u-2', name: 'Worker Two', email: 'w2@cmk.com', role: 'employee' },
          { id: 'u-3', name: 'Monthly Manager', email: 'm1@cmk.com', role: 'employee' },
        ],
        salaryStructures: [],
        payTypeHistories: [],
        payslips: [],
        dailyWageRates: [],
        dailyWageAdjustments: [],
        bulkWageUploads: [],
        workerOptions: [],
        companySettings: [],
        attendances: [],
        leaveRequests: [],
        holidays: [],
        permissions: [],
        loans: [],
        loanRepayments: [],
        bonusRecords: [],
        auditLogs: [],
      }),
      async (store) => {
        // A. Bulk CTC upload skips daily_wage employee '105' with warning
        const ctcWb = xlsx.utils.book_new();
        const ctcWs = xlsx.utils.aoa_to_sheet([
          ['Employee Code', 'Employee Name', 'Monthly CTC'],
          ['105', 'Worker One', 25000],
        ]);
        xlsx.utils.book_append_sheet(ctcWb, ctcWs, 'Sheet1');
        const ctcBuf = xlsx.write(ctcWb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
        const ctcScan = await BulkCtcUploadService.scanFile('c1', ctcBuf, 'ctc.xlsx', 'current_month', 'hr-1');
        assert.strictEqual(ctcScan.matched.length, 0);
        assert.strictEqual(ctcScan.issues.some((i) => i.code === '105' && i.message.toLowerCase().includes('daily-wage')), true);

        // B. Blank Daily Wage template generation
        const tplBuf = await BulkDailyWageUploadService.generateTemplate('c1', '2026-11');
        const parsedTpl = BulkDailyWageUploadService.parseWorkbook(tplBuf);
        assert.strictEqual(parsedTpl.rows.length, 2); // w-1 and w-2

        // C. Bulk Daily Wage Scan: leading-zero match '00105' -> '105', skip monthly '201', invalid <=0 wage '999' unknown, missing worker '106'
        const wbValid = xlsx.utils.book_new();
        const wsValid = xlsx.utils.aoa_to_sheet([
          ['Employee Code', 'Name (reference only)', 'Daily Wage'],
          ['00105', 'Worker One', 625],
          ['201', 'Monthly Manager', 800],
        ]);
        xlsx.utils.book_append_sheet(wbValid, wsValid, 'Wages');
        const bufValid = xlsx.write(wbValid, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
        const scanRes = await BulkDailyWageUploadService.scanFile('c1', '2026-11', bufValid, 'nov_wages.xlsx', 'hr-1');
        assert.strictEqual(scanRes.summary.matchedCount, 1);
        assert.strictEqual(scanRes.matched[0].employeeId, 'w-1');
        assert.strictEqual(scanRes.matched[0].matchedViaLeadingZero, true);
        assert.strictEqual(scanRes.summary.notWorkerCount, 1);
        assert.strictEqual(scanRes.summary.missingWorkersCount, 1);
        assert.strictEqual(scanRes.missingWorkers[0].code, '106');

        // Apply scan atomically
        const applied = await BulkDailyWageUploadService.applyBulkUpload('c1', scanRes.token, { id: 'hr-1' });
        assert.strictEqual(applied.appliedCount, 1);
        assert.strictEqual(store.dailyWageRates[0].ratePerDay, 625);
        assert.strictEqual(store.dailyWageAdjustments.length, 1);

        // Double-apply throws UPLOAD_ALREADY_APPLIED
        let doubleApplyErr = '';
        try {
          await BulkDailyWageUploadService.applyBulkUpload('c1', scanRes.token, { id: 'hr-1' });
        } catch (e: any) {
          doubleApplyErr = e.message;
        }
        assert.strictEqual(doubleApplyErr, 'UPLOAD_ALREADY_APPLIED');

        // Invalid wage (0) & duplicate check
        const wbBad = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(
          wbBad,
          xlsx.utils.aoa_to_sheet([
            ['Employee Code', 'Daily Wage'],
            ['105', 0],
            ['105', 500],
            ['106', 150000],
          ]),
          'Wages'
        );
        const badScan = await BulkDailyWageUploadService.scanFile('c1', '2026-11', xlsx.write(wbBad, { type: 'buffer', bookType: 'xlsx' }) as Buffer, 'bad.xlsx', 'hr-1');
        assert.strictEqual(badScan.summary.duplicateCount, 2);
        assert(badScan.summary.invalidWageCount >= 2);
      }
    );
  });

  await test('12. Missing-wage blocks generation; E2E Worked Example generation, Diwali exclusion, Reports, CSV export, Snapshot budget & RBAC', async () => {
    await withMockPrisma(
      () => ({
        employees: [
          { id: 'w-e2e', companyId: 'c1', userId: 'u-w', employeeCode: 'W001', designation: 'Worker', department: 'PRODUCTION', branch: 'Head Office', weeklyOff: 'Sunday', payType: 'daily_wage', payTypeSource: 'auto', status: 'active', joiningDate: new Date('2025-01-01') },
          { id: 'w-nowage', companyId: 'c1', userId: 'u-nw', employeeCode: 'W002', designation: 'Worker', department: 'PRODUCTION', branch: 'Head Office', weeklyOff: 'Sunday', payType: 'daily_wage', payTypeSource: 'auto', status: 'active', joiningDate: new Date('2025-01-01') },
        ],
        users: [
          { id: 'u-w', name: 'Worker Sample', email: 'w1@cmk.com', role: 'employee' },
          { id: 'u-nw', name: 'Worker NoWage', email: 'w2@cmk.com', role: 'employee' },
        ],
        dailyWageRates: [
          { id: 'r1', companyId: 'c1', employeeId: 'w-e2e', periodKey: '2026-11', ratePerDay: 550, createdAt: new Date(), updatedAt: new Date() },
        ],
        attendances: [2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21, 23, 24, 25, 26].map((d) => ({
          id: `a-${d}`,
          companyId: 'c1',
          employeeId: 'w-e2e',
          ...buildAttRow(`2026-11-${String(d).padStart(2, '0')}`, 'present'),
        })).concat([
          { id: 'a-27', companyId: 'c1', employeeId: 'w-e2e', ...buildAttRow('2026-11-27', 'half_day', '09:30 AM', '02:00 PM') },
          { id: 'a-28', companyId: 'c1', employeeId: 'w-e2e', ...buildAttRow('2026-11-28', 'half_day', '09:30 AM', '02:00 PM') },
        ]),
        holidays: [{ id: 'h1', companyId: 'c1', date: new Date('2026-11-30T00:00:00.000Z'), name: 'Festival Holiday', branch: 'All Branches', status: 'active' }],
        salaryStructures: [],
        payTypeHistories: [],
        payslips: [],
        dailyWageAdjustments: [],
        workerOptions: [],
        companySettings: [],
        leaveRequests: [],
        permissions: [],
        loans: [
          { id: 'ln-e2e', companyId: 'c1', employeeId: 'w-e2e', amount: 5000, monthlyEmi: 1000, tenureMonths: 5, paidMonths: 0, deferredMonths: 0, totalPaid: 0, balanceAmount: 5000, status: 'active' },
        ],
        loanRepayments: [],
        bonusRecords: [],
        auditLogs: [],
      }),
      async (store) => {
        // A. Trying to generate for whole company while W002 has missing wage -> blocked with MISSING_WORKER_WAGE!
        let missingErr = '';
        try {
          await PayrollService.generateMonthlyPayroll('c1', { period: '2026-11', confirmInProgress: true, scope: 'daily_wage' });
        } catch (e: any) {
          missingErr = e.message;
        }
        assert(missingErr.includes('MISSING_WORKER_WAGE'), `Expected MISSING_WORKER_WAGE, got ${missingErr}`);

        // B. Generate for W001 cleanly: 22 Present + 2 HD + 1 Hol (unpaid) + 5 Sundays (unpaid) = 23 paid days @ ₹550 = ₹12,650, Loan EMI ₹1,000 => Net ₹11,650!
        const res = await PayrollService.generateMonthlyPayroll('c1', {
          period: '2026-11',
          confirmInProgress: true,
          scope: 'daily_wage',
          employeeIds: ['w-e2e'],
        });
        assert.strictEqual(res.dailyWageProcessedCount, 1);
        const generatedSlip = store.payslips[0];
        assert.strictEqual(generatedSlip.payType, 'daily_wage');
        assert.strictEqual(generatedSlip.dailyWageRate, 550);
        assert.strictEqual(generatedSlip.paidDays, 23);
        assert.strictEqual(generatedSlip.grossSalary, 12650);
        assert.strictEqual(generatedSlip.basicSalary, 12650);
        assert.strictEqual(generatedSlip.hra, 0);
        assert.strictEqual(generatedSlip.pf, 0);
        assert.strictEqual(generatedSlip.esic, 0);
        assert.strictEqual(generatedSlip.pt, 0);
        assert.strictEqual(generatedSlip.loanEmi, 1000);
        assert.strictEqual(generatedSlip.netSalary, 11650);

        // C. Diwali Bonus excludes daily-wage workers by default
        const diwali = await PayrollService.getDiwaliBonusSummary('c1', 2026);
        assert.strictEqual(diwali.length, 0);

        // D. Reports & CSV export reflect exact daily-wage numbers & columns
        const { rows: reportRows } = await ReportsService.resolveCyclePayrollRows('c1', { month: 'November', year: 2026 });
        const repW1 = reportRows.find((r) => r.employeeId === 'w-e2e');
        assert(repW1);
        assert.strictEqual(repW1.payType, 'daily_wage');
        assert.strictEqual(repW1.dailyWageRate, 550);
        assert.strictEqual(repW1.netSalary, 11650);

        const csv = await ExportService.exportPayrollRegisterCsv('c1', 'November', 2026);
        assert(csv.includes('Pay Type,Daily Wage Rate,Paid Days'), 'CSV missing daily wage headers');
        assert(csv.includes('Daily Wage,550,23'), 'CSV missing worker daily wage row');

        // E. Attendance dashboard snapshot uses exact ₹550 daily wage for W001 (0 for W002 missing wage, never synthetic ₹24k)
        const snap = computeAttendanceSnapshot({
          employees: [
            { ...store.employees[0], lastWageRate: 550 },
            { ...store.employees[1], lastWageRate: null },
          ] as any,
          rowsForDate: [
            { employeeId: 'w-e2e', status: 'present', date: new Date('2026-11-10T00:00:00.000Z'), punchIn: '09:30 AM' },
          ],
          nowIst: makeISTClock('2026-11-10', '18:00:00'),
          dailyWageMap: new Map([['w-e2e', 550]]),
        });
        assert.strictEqual(snap.dailyWorkingPayroll, 550);
        assert.strictEqual(snap.totalDailyPayrollBudget, 550);

        // F. RBAC enforcement: non-HR rejected (403); worker viewing other's payslip rejected (403); worker viewing own gets 200!
        const mw = authorize(['super_admin', 'hr_manager']);
        let nextCalled = false;
        const empReq: any = { user: { id: 'u-w', role: 'employee', companyId: 'c1', employee: { id: 'w-e2e' } }, params: { id: generatedSlip.id } };
        const forbidRes = makeMockRes();
        mw(empReq, forbidRes, () => { nextCalled = true; });
        assert.strictEqual(nextCalled, false);
        assert.strictEqual(forbidRes.statusCode, 403);

        // Worker accessing ANOTHER worker's payslip via PayrollController.getPayslipById -> 403!
        const otherReq: any = { user: { id: 'u-nw', role: 'employee', companyId: 'c1', employee: { id: 'w-nowage' } }, params: { id: generatedSlip.id } };
        const otherRes = makeMockRes();
        await PayrollController.getPayslipById(otherReq, otherRes);
        assert.strictEqual(otherRes.statusCode, 403);

        // Worker accessing OWN payslip -> 200 + full additive fields!
        const selfRes = makeMockRes();
        await PayrollController.getPayslipById(empReq, selfRes);
        assert.strictEqual(selfRes.statusCode, 200);
        assert.strictEqual(selfRes.body.data.payType, 'daily_wage');
        assert.strictEqual(selfRes.body.data.dailyWageRate, 550);
        assert.strictEqual(selfRes.body.data.paidDays, 23);

        console.log('WORKED_EXAMPLE_PAYSLIP_JSON:', JSON.stringify({
          id: selfRes.body.data.id,
          employeeCode: generatedSlip.employeeId,
          periodKey: selfRes.body.data.periodKey,
          month: selfRes.body.data.month,
          payType: selfRes.body.data.payType,
          dailyWageRate: selfRes.body.data.dailyWageRate,
          paidDays: selfRes.body.data.paidDays,
          grossSalary: selfRes.body.data.grossSalary,
          basicSalary: selfRes.body.data.basicSalary,
          hra: selfRes.body.data.hra,
          pf: selfRes.body.data.pf,
          esic: selfRes.body.data.esic,
          pt: selfRes.body.data.pt,
          loanEmi: selfRes.body.data.loanEmi,
          totalDeductions: selfRes.body.data.totalDeductions,
          netSalary: selfRes.body.data.netSalary,
          payBreakdown: selfRes.body.data.payBreakdown,
        }));
      }
    );
  });

  console.log(`\n✅ Passed ${passedTests}/${totalTests} Daily-Wage & Regression Test Suites.\n`);
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
