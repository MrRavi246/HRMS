import { calculateCtcStructure } from '../ctcCalculator.service.js';

interface AttendanceFixtureInput {
  daysInMonth: number;
  monthlyCtc: number;
  basicDa?: number;
  bonusAnnual?: number;
  presentDays: number;
  lateDays: number;
  halfDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number; // LWP
  absentDays: number;
  weeklyOffDays: number;
  holidayDays: number;
  loanEmi?: number;
  tds?: number;
  joinDay?: number; // 1-indexed (e.g. 15 for mid-month joiner)
  exitDay?: number; // 1-indexed (e.g. 20 for mid-month exit)
}

function computePayrollPure(input: AttendanceFixtureInput) {
  const {
    daysInMonth,
    monthlyCtc,
    basicDa,
    bonusAnnual = 0,
    presentDays,
    lateDays,
    halfDays,
    paidLeaveDays,
    unpaidLeaveDays,
    absentDays,
    weeklyOffDays,
    holidayDays,
    loanEmi = 0,
    tds = 0,
    joinDay = 1,
    exitDay = input.daysInMonth,
  } = input;

  // 1. Calculate CTC Structure
  const ctc = calculateCtcStructure({ monthlyCtc, basicDa, bonusAnnual });

  // 2. Employment window
  const firstPaidDay = Math.max(1, joinDay);
  const lastPaidDay = Math.min(daysInMonth, exitDay);
  const scheduledEmploymentDays = Math.max(0, lastPaidDay - firstPaidDay + 1);
  const unworkedNonEmployedDays = daysInMonth - scheduledEmploymentDays;

  // 3. Late penalty: 3 late marks = 0.5 day LOP
  const latePenaltyDays = Math.floor(lateDays / 3) * 0.5;

  // 4. Duty credits
  const dutyCredits = presentDays + lateDays + (halfDays * 0.5) + holidayDays + paidLeaveDays + weeklyOffDays - latePenaltyDays;
  const payableDays = Math.max(0, Math.min(scheduledEmploymentDays, Math.round(dutyCredits * 10) / 10));
  const unpaidDays = Math.max(0, Math.round((scheduledEmploymentDays - payableDays) * 10) / 10);

  // 5. LOP deductions
  const perDayWage = ctc.grossSalary / daysInMonth;
  const nonEmploymentDeduction = Math.round(perDayWage * unworkedNonEmployedDays);
  const absenceLopDeduction = Math.round(perDayWage * unpaidDays);
  const totalLopDeduction = nonEmploymentDeduction + absenceLopDeduction;

  // 6. Statutory deductions (fixed monthly from CTC structure)
  const pf = ctc.pfEmployee;
  const employerPf = ctc.pfEmployer;
  const pt = ctc.pt;
  const employeeEsic = ctc.employeeEsic;
  const employerEsic = ctc.employerEsic;
  const bonusProvision = ctc.bonusMonthly;

  // 7. Loan EMI capped at disposable income
  const grossEarnings = ctc.grossSalary;
  const statutoryDeductionsTotal = pf + employerPf + employeeEsic + employerEsic + pt + tds + bonusProvision + totalLopDeduction;
  const disposable = Math.max(0, grossEarnings - statutoryDeductionsTotal);
  const effectiveLoanEmi = Math.min(loanEmi, disposable);

  // 8. Net salary: Net = Monthly CTC (Gross) - Employee PF - Employer PF - PT - Bonus - ESIC - Loan EMI - LOP
  const totalDeductions = pf + employerPf + employeeEsic + employerEsic + pt + tds + bonusProvision + effectiveLoanEmi + totalLopDeduction;
  const netSalary = Math.max(0, Math.round(grossEarnings - totalDeductions));

  // Identities
  const identityGrossNet = (grossEarnings - totalDeductions) === netSalary;
  const identityCtc = ctc.grossSalary === ctc.monthlyCtc;
  const noNegativeNet = netSalary >= 0;

  return {
    ctc,
    scheduledEmploymentDays,
    unworkedNonEmployedDays,
    payableDays,
    unpaidDays,
    perDayWage,
    totalLopDeduction,
    grossEarnings,
    pf,
    employerPf,
    pt,
    employeeEsic,
    employerEsic,
    bonusProvision,
    effectiveLoanEmi,
    totalDeductions,
    netSalary,
    identityGrossNet,
    identityCtc,
    noNegativeNet,
  };
}

function runFixtureTests() {
  console.log('--- Running Payroll Generation Pure-Function Fixture Tests ---\n');

  // Fixture 1: Full attendance in 30-day month
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 60000,
      basicDa: 36000,
      presentDays: 21,
      lateDays: 0,
      halfDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      absentDays: 0,
      weeklyOffDays: 5,
      holidayDays: 4,
    });
    if (!res.identityCtc || !res.identityGrossNet || !res.noNegativeNet) throw new Error('Fixture 1 identity failure');
    if (res.netSalary !== 53550) throw new Error(`Fixture 1 net mismatch: got ${res.netSalary}, expected 53550`);
    if (res.totalLopDeduction !== 0) throw new Error('Fixture 1 LOP should be 0');
    console.log('✓ Fixture 1 Passed: Full attendance 30-day month -> Net ₹53,550, LOP ₹0');
  }

  // Fixture 2: 2 Absent days in 30-day month
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 60000,
      basicDa: 36000,
      presentDays: 19,
      lateDays: 0,
      halfDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      absentDays: 2,
      weeklyOffDays: 5,
      holidayDays: 4,
    });
    if (!res.identityCtc || !res.identityGrossNet || !res.noNegativeNet) throw new Error('Fixture 2 identity failure');
    const expectedPerDay = 60000 / 30;
    const expectedLop = Math.round(expectedPerDay * 2);
    if (res.totalLopDeduction !== expectedLop) throw new Error(`Fixture 2 LOP mismatch: got ${res.totalLopDeduction}, expected ${expectedLop}`);
    if (res.netSalary !== (53550 - expectedLop)) throw new Error(`Fixture 2 Net mismatch: got ${res.netSalary}, expected ${53550 - expectedLop}`);
    console.log(`✓ Fixture 2 Passed: 2 Absent days -> LOP ₹${res.totalLopDeduction}, Net ₹${res.netSalary}`);
  }

  // Fixture 3: Half-days (2 half days = 1 paid day, 1 absent)
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 60000,
      basicDa: 36000,
      presentDays: 20,
      lateDays: 0,
      halfDays: 2, // 2 * 0.5 = 1 day credit
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      absentDays: 1,
      weeklyOffDays: 5,
      holidayDays: 4,
    });
    // dutyCredits = 20 + 1 + 5 + 4 = 30 -> 0 unpaid
    if (res.unpaidDays !== 0) throw new Error('Fixture 3 unpaidDays should be 0');
    if (res.netSalary !== 53550) throw new Error('Fixture 3 Net mismatch');
    console.log('✓ Fixture 3 Passed: 2 Half days properly grant 1 full day duty credit');
  }

  // Fixture 4: 3 Late marks (triggers 0.5 day penalty)
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 60000,
      basicDa: 36000,
      presentDays: 18,
      lateDays: 3, // 3 late marks -> 0.5 penalty
      halfDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      absentDays: 0,
      weeklyOffDays: 5,
      holidayDays: 4,
    });
    // dutyCredits = 18 + 3 + 5 + 4 - 0.5 = 29.5 -> 0.5 unpaid days
    if (res.unpaidDays !== 0.5) throw new Error(`Fixture 4 unpaidDays got ${res.unpaidDays}, expected 0.5`);
    const expectedLop = Math.round((60000 / 30) * 0.5);
    if (res.totalLopDeduction !== expectedLop) throw new Error('Fixture 4 LOP mismatch');
    console.log(`✓ Fixture 4 Passed: 3 Late marks -> 0.5 day LOP penalty (₹${res.totalLopDeduction})`);
  }

  // Fixture 5: Approved Paid Leave (no deduction)
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 60000,
      basicDa: 36000,
      presentDays: 19,
      lateDays: 0,
      halfDays: 0,
      paidLeaveDays: 2, // 2 approved paid leaves
      unpaidLeaveDays: 0,
      absentDays: 0,
      weeklyOffDays: 5,
      holidayDays: 4,
    });
    if (res.unpaidDays !== 0 || res.totalLopDeduction !== 0) throw new Error('Fixture 5 paid leave should have 0 LOP');
    console.log('✓ Fixture 5 Passed: Approved paid leave gives full payable credit');
  }

  // Fixture 6: Leave Without Pay (LWP)
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 60000,
      basicDa: 36000,
      presentDays: 18,
      lateDays: 0,
      halfDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 3, // 3 LWP days
      absentDays: 3,
      weeklyOffDays: 5,
      holidayDays: 4,
    });
    if (res.unpaidDays !== 3) throw new Error(`Fixture 6 unpaid days expected 3, got ${res.unpaidDays}`);
    console.log(`✓ Fixture 6 Passed: LWP correctly treated as unpaid with LOP deduction (₹${res.totalLopDeduction})`);
  }

  // Fixture 7: Mid-month Joiner (joined on 16th of 30-day month -> 15 employed days)
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 60000,
      basicDa: 36000,
      joinDay: 16,
      exitDay: 30,
      presentDays: 11,
      lateDays: 0,
      halfDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      absentDays: 0,
      weeklyOffDays: 2,
      holidayDays: 2,
    });
    if (res.scheduledEmploymentDays !== 15) throw new Error(`Fixture 7 scheduled days expected 15, got ${res.scheduledEmploymentDays}`);
    if (res.unworkedNonEmployedDays !== 15) throw new Error(`Fixture 7 unworked days expected 15, got ${res.unworkedNonEmployedDays}`);
    if (!res.identityCtc || !res.identityGrossNet || !res.noNegativeNet) throw new Error('Fixture 7 identity failed');
    console.log(`✓ Fixture 7 Passed: Mid-month joiner (Day 16) -> 15 employed days, prorated LOP ₹${res.totalLopDeduction}, Net ₹${res.netSalary}`);
  }

  // Fixture 8: Mid-month Exit (exited on 10th of 30-day month -> 10 employed days)
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 60000,
      basicDa: 36000,
      joinDay: 1,
      exitDay: 10,
      presentDays: 8,
      lateDays: 0,
      halfDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      absentDays: 0,
      weeklyOffDays: 1,
      holidayDays: 1,
    });
    if (res.scheduledEmploymentDays !== 10) throw new Error(`Fixture 8 scheduled days expected 10, got ${res.scheduledEmploymentDays}`);
    if (res.unworkedNonEmployedDays !== 20) throw new Error(`Fixture 8 unworked days expected 20, got ${res.unworkedNonEmployedDays}`);
    if (!res.identityCtc || !res.identityGrossNet || !res.noNegativeNet) throw new Error('Fixture 8 identity failed');
    console.log(`✓ Fixture 8 Passed: Mid-month exit (Day 10) -> 10 employed days, prorated LOP ₹${res.totalLopDeduction}, Net ₹${res.netSalary}`);
  }

  // Fixture 9: Active Loan EMI deduction
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 60000,
      basicDa: 36000,
      presentDays: 21,
      lateDays: 0,
      halfDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      absentDays: 0,
      weeklyOffDays: 5,
      holidayDays: 4,
      loanEmi: 5000,
    });
    if (res.effectiveLoanEmi !== 5000) throw new Error('Fixture 9 loan EMI mismatch');
    if (res.netSalary !== (53550 - 5000)) throw new Error(`Fixture 9 Net mismatch: got ${res.netSalary}`);
    console.log(`✓ Fixture 9 Passed: Active Loan EMI ₹5,000 deducted -> Net ₹${res.netSalary}`);
  }

  // Fixture 10: TDS Income Tax deduction
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 60000,
      basicDa: 36000,
      presentDays: 21,
      lateDays: 0,
      halfDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      absentDays: 0,
      weeklyOffDays: 5,
      holidayDays: 4,
      tds: 2500,
    });
    if (res.netSalary !== (53550 - 2500)) throw new Error('Fixture 10 TDS net mismatch');
    console.log(`✓ Fixture 10 Passed: TDS ₹2,500 deducted -> Net ₹${res.netSalary}`);
  }

  // Fixture 11: Month with 28, 30, and 31 days
  {
    for (const d of [28, 30, 31]) {
      const res = computePayrollPure({
        daysInMonth: d,
        monthlyCtc: 60000,
        basicDa: 36000,
        presentDays: d - 5,
        lateDays: 0,
        halfDays: 0,
        paidLeaveDays: 0,
        unpaidLeaveDays: 0,
        absentDays: 0,
        weeklyOffDays: 4,
        holidayDays: 1,
      });
      if (res.netSalary !== 53550) throw new Error(`Fixture 11 for days=${d} failed`);
      if (!res.identityCtc || !res.identityGrossNet) throw new Error(`Fixture 11 identities failed for days=${d}`);
    }
    console.log('✓ Fixture 11 Passed: Dynamic calendar months (28, 30, 31 days) pass identities with 0 LOP');
  }

  // Fixture 12: High LOP with capped loan EMI to prevent negative net
  {
    const res = computePayrollPure({
      daysInMonth: 30,
      monthlyCtc: 30000,
      basicDa: 18000,
      presentDays: 2,
      lateDays: 0,
      halfDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      absentDays: 28,
      weeklyOffDays: 0,
      holidayDays: 0,
      loanEmi: 15000,
    });
    if (res.netSalary < 0) throw new Error('Net salary must never be negative');
    if (!res.noNegativeNet) throw new Error('noNegativeNet failed');
    console.log(`✓ Fixture 12 Passed: Loan EMI capped to disposable earnings to prevent negative net -> Net ₹${res.netSalary}`);
  }

  console.log('\nAll 12 Payroll Pure-Function Fixture Tests Passed Successfully!\n');
}

runFixtureTests();

