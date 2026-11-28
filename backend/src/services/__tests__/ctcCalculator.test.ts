import { calculateCtcStructure, resolveStructureComponents } from '../ctcCalculator.service.js';

function assertEqual(actual: any, expected: any, desc: string) {
  if (actual !== expected) {
    throw new Error(`Assertion failed for ${desc}: expected ${expected}, got ${actual}`);
  }
}

function runTests() {
  console.log('Running calculateCtcStructure unit tests...\n');

  // Acceptance Test 1: Fake employee C=60000, B=36000, bonusAnnual=0 (Gross = CTC = 60000)
  {
    const res = calculateCtcStructure({ monthlyCtc: 60000, basicDa: 36000, bonusAnnual: 0 });
    assertEqual(res.monthlyCtc, 60000, 'Test 1 monthlyCtc');
    assertEqual(res.basicDa, 36000, 'Test 1 basicDa');
    assertEqual(res.bonusMonthly, 0, 'Test 1 bonusMonthly');
    assertEqual(res.pfEmployer, 3250, 'Test 1 pfEmployer');
    assertEqual(res.employerContribution, 3250, 'Test 1 employerContribution');
    assertEqual(res.grossSalary, 60000, 'Test 1 grossSalary');
    assertEqual(res.hra, 24000, 'Test 1 hra');
    assertEqual(res.pfEmployee, 3000, 'Test 1 pfEmployee');
    assertEqual(res.pt, 200, 'Test 1 pt');
    assertEqual(res.totalDeductions, 6450, 'Test 1 totalDeductions (3000 + 3250 + 200)');
    assertEqual(res.netSalary, 53550, 'Test 1 netSalary (60000 - 6450)');
    assertEqual(res.yearlyCtc, 720000, 'Test 1 yearlyCtc');
    assertEqual(res.identityCheck, true, 'Test 1 identityCheck');
    const bif = res.bifurcation.netSalary + res.bifurcation.pfTotal + res.bifurcation.pt + res.bifurcation.bonusMonthly + res.bifurcation.esicTotal;
    assertEqual(bif, 60000, 'Test 1 bifurcation sum');
    console.log('✓ Acceptance Test 1 Passed: C=60000, B=36000, bonus=0 -> Net 53550, Gross 60000, HRA 24000');
  }

  // Acceptance Test 2: bonusAnnual=12000 (monthly 1000)
  {
    const res = calculateCtcStructure({ monthlyCtc: 60000, basicDa: 36000, bonusAnnual: 12000 });
    assertEqual(res.bonusMonthly, 1000, 'Test 2 bonusMonthly');
    assertEqual(res.employerContribution, 4250, 'Test 2 employerContribution');
    assertEqual(res.grossSalary, 60000, 'Test 2 grossSalary');
    assertEqual(res.hra, 24000, 'Test 2 hra');
    assertEqual(res.totalDeductions, 7450, 'Test 2 totalDeductions (6450 + 1000)');
    assertEqual(res.netSalary, 52550, 'Test 2 netSalary');
    assertEqual(res.identityCheck, true, 'Test 2 identityCheck');
    console.log('✓ Acceptance Test 2 Passed: bonusAnnual 12000 -> Gross 60000, HRA 24000, Net 52550');
  }

  // Test 3: basic < 25000 (12% / 13% PF)
  {
    const res = calculateCtcStructure({ monthlyCtc: 30000, basicDa: 18000, bonusAnnual: 0 });
    // B = 18000 < 25000
    // P = 18000 * 0.12 = 2160
    // E = 18000 * 0.13 = 2340
    assertEqual(res.pfEmployee, 2160, 'Test 3 pfEmployee');
    assertEqual(res.pfEmployer, 2340, 'Test 3 pfEmployer');
    assertEqual(res.employerContribution, 2340, 'Test 3 employerContribution');
    assertEqual(res.grossSalary, 30000, 'Test 3 grossSalary');
    assertEqual(res.hra, 12000, 'Test 3 hra');
    assertEqual(res.pt, 200, 'Test 3 pt');
    assertEqual(res.totalDeductions, 4700, 'Test 3 totalDeductions (2160 + 2340 + 200)');
    assertEqual(res.netSalary, 25300, 'Test 3 netSalary (30000 - 4700)');
    assertEqual(res.identityCheck, true, 'Test 3 identityCheck');
    console.log('✓ Test 3 Passed: Basic < 25000 -> PF 12% (2160) & Employer PF 13% (2340), Net 25300');
  }

  // Test 4: gross < 12000 (no PT), default ESIC applies when gross <= 21000 and unspecified
  {
    const res = calculateCtcStructure({ monthlyCtc: 10000, basicDa: 6000, bonusAnnual: 0 });
    // B = 6000
    // P = 6000 * 0.12 = 720
    // E = 6000 * 0.13 = 780
    // G = 10000 <= 21000 -> default ESIC applies (cut from Basic 6000)
    // employerEsic = round(6000 * 0.0325) = 195
    // employeeEsic = round(6000 * 0.0075) = 45
    // totalDeductions = 720 + 780 + 195 + 45 = 1740
    // netSalary = 10000 - 1740 = 8260
    // PT = G < 12000 ? 0
    assertEqual(res.grossSalary, 10000, 'Test 4 grossSalary');
    assertEqual(res.pt, 0, 'Test 4 PT is 0 for gross < 12000');
    assertEqual(res.employeeEsic, 45, 'Test 4 employeeEsic');
    assertEqual(res.employerEsic, 195, 'Test 4 employerEsic');
    assertEqual(res.netSalary, 8260, 'Test 4 netSalary');
    assertEqual(res.identityCheck, true, 'Test 4 identityCheck');
    console.log('✓ Test 4 Passed: Gross < 12000 -> PT = 0, Net 8260');
  }

  // Test 4B: gross < 21000 with explicitly UNCHECKED esicApplicable = false -> NO ESIC deducted!
  {
    const res = calculateCtcStructure({ monthlyCtc: 10000, basicDa: 6000, bonusAnnual: 0, esicApplicable: false });
    // B = 6000
    // P = 6000 * 0.12 = 720
    // E = 6000 * 0.13 = 780
    // esicApplicable is FALSE -> ESIC = 0 even though Gross <= 21000!
    assertEqual(res.employeeEsic, 0, 'Test 4B employeeEsic must be 0 when unchecked');
    assertEqual(res.employerEsic, 0, 'Test 4B employerEsic must be 0 when unchecked');
    assertEqual(res.netSalary, 8500, 'Test 4B netSalary without ESIC = 8500');
    assertEqual(res.identityCheck, true, 'Test 4B identityCheck');
    console.log('✓ Test 4B Passed: Explicit esicApplicable = false -> ESIC = 0, Net 8500');
  }

  // Test 4C: gross <= 21000 with esicApplicable = false even if employerEsicApplicable was true
  {
    const res = calculateCtcStructure({ monthlyCtc: 18000, basicDa: 10800, bonusAnnual: 0, esicApplicable: false, employerEsicApplicable: true });
    assertEqual(res.employeeEsic, 0, 'Test 4C employeeEsic must be 0 when ESIC is off');
    assertEqual(res.employerEsic, 0, 'Test 4C employerEsic must be 0 when ESIC is off even if employerEsic was true');
    assertEqual(res.identityCheck, true, 'Test 4C identityCheck');
    console.log('✓ Test 4C Passed: esicApplicable = false overrides employerEsicApplicable');
  }

  // Test 5: B > G error
  {
    let threw = false;
    try {
      calculateCtcStructure({ monthlyCtc: 20000, basicDa: 25000 });
    } catch (err: any) {
      threw = true;
      assertEqual(err.message, 'Basic+DA and Advance Bonus together exceed gross salary', 'Test 5 error message');
    }
    assertEqual(threw, true, 'Test 5 threw error');
    console.log('✓ Test 5 Passed: B > G properly throws "Basic+DA exceeds gross"');
  }

  // Test 6: Default basicDa (60% of CTC)
  {
    const res = calculateCtcStructure({ monthlyCtc: 60000 });
    assertEqual(res.basicDa, 36000, 'Test 6 default basicDa 60% of 60000');
    assertEqual(res.netSalary, 53550, 'Test 6 netSalary matches acceptance');
    console.log('✓ Test 6 Passed: Default basicDa auto-computes to 60% of CTC');
  }

  // Test 7: Employer ESIC cut from employee side in deduction (cut from Basic Salary)
  {
    const res = calculateCtcStructure({
      monthlyCtc: 30000,
      basicDa: 18000,
      esicApplicable: true,
      employerEsicApplicable: true,
    });
    // G = 30000, B = 18000
    // P = 18000 * 0.12 = 2160
    // E = 18000 * 0.13 = 2340
    // PT = 200
    // employeeEsic = 18000 * 0.0075 = 135
    // employerEsic = 18000 * 0.0325 = 585
    // totalDeductions = 2160 + 2340 + 200 + 135 + 585 = 5420
    // netSalary = 30000 - 5420 = 24580
    assertEqual(res.employeeEsic, 135, 'Test 7 employeeEsic');
    assertEqual(res.employerEsic, 585, 'Test 7 employerEsic');
    assertEqual(res.totalDeductions, 5420, 'Test 7 totalDeductions');
    assertEqual(res.netSalary, 24580, 'Test 7 netSalary');
    assertEqual(res.identityCheck, true, 'Test 7 identityCheck');
    console.log('✓ Test 7 Passed: Employer ESIC 3.25% (585) & Employee ESIC (135) cut from employee in deductions, Net 24580');
  }

  // Test 8: Custom statutory applicability flags & explicit allowances (SalaryStructure parity)
  {
    const calc = calculateCtcStructure({
      monthlyCtc: 50000,
      basicDa: 30000,
      hra: 15000,
      conveyance: 2000,
      specialAllowance: 3000,
      bonusAnnual: 12000,
      pfApplicable: true,
      pfType: 'amount',
      pfValue: 1800,
      employerPfApplicable: false,
      ptApplicable: false,
      esicApplicable: false,
      tdsMonthly: 500,
      otherDeductions: 250,
    });
    assertEqual(calc.basicDa, 30000, 'Test 8 calc basicDa');
    assertEqual(calc.hra, 15000, 'Test 8 calc hra');
    assertEqual(calc.conveyance, 2000, 'Test 8 calc conveyance');
    assertEqual(calc.specialAllowance, 3000, 'Test 8 calc specialAllowance');
    assertEqual(calc.pfEmployee, 1800, 'Test 8 calc custom pf');
    assertEqual(calc.pfEmployer, 0, 'Test 8 calc disabled employerPf');
    assertEqual(calc.pt, 0, 'Test 8 calc disabled PT');
    assertEqual(calc.totalDeductions, 3550, 'Test 8 calc totalDeductions (1800 + 0 + 0 + 1000 + 500 + 250)');
    assertEqual(calc.netSalary, 46450, 'Test 8 calc netSalary (50000 - 3550)');
    assertEqual(calc.identityCheck, true, 'Test 8 calc identityCheck');

    const resolved = resolveStructureComponents({
      grossSalary: 50000,
      basicSalary: 30000,
      hra: 15000,
      conveyance: 2000,
      specialAllowance: 3000,
      pfApplicable: true,
      pfType: 'amount',
      pfValue: 1800,
      employerPfApplicable: false,
      ptApplicable: false,
      esicApplicable: false,
      diwaliBonusApplicable: true,
      diwaliBonusType: 'amount',
      diwaliBonusValue: 1000,
      tdsMonthly: 500,
      otherDeductions: 250,
    });
    assertEqual(resolved.grossSalary, calc.grossSalary, 'Test 8 resolved grossSalary parity');
    assertEqual(resolved.pf, calc.pfEmployee, 'Test 8 resolved pf parity');
    assertEqual(resolved.employerPf, calc.pfEmployer, 'Test 8 resolved employerPf parity');
    assertEqual(resolved.pt, calc.pt, 'Test 8 resolved pt parity');
    assertEqual(resolved.bonusMonthly, calc.bonusMonthly, 'Test 8 resolved bonusMonthly parity');
    assertEqual(resolved.totalFixedDeductions, calc.totalDeductions, 'Test 8 resolved totalFixedDeductions parity');
    assertEqual(resolved.netSalaryBeforeLop, calc.netSalary, 'Test 8 resolved netSalary parity');
    console.log('✓ Test 8 Passed: calculateCtcStructure & resolveStructureComponents produce identical parity with custom flags');
  }

  // Test 9: resolveStructureComponents does NOT route unallocated amount into specialAllowance by default
  {
    const resolved = resolveStructureComponents({
      grossSalary: 60000,
      basicSalary: 36000,
      hra: 20000,
      advanceBonusApplicable: true,
      advanceBonusAmount: 1000,
      pfApplicable: true,
      employerPfApplicable: true,
      ptApplicable: true,
      ptAmount: 200,
      esicApplicable: false,
      diwaliBonusApplicable: false,
    });
    // Earnings: 36000 Basic + 20000 HRA + 1000 AdvBonus; unallocated 3000 stays out of Special Allowance (0)
    assertEqual(resolved.specialAllowance, 0, 'Test 9 unallocated remainder must not auto-go to specialAllowance');
    assertEqual(resolved.hra, 20000, 'Test 9 explicit hra preserved');
    assertEqual(resolved.advanceBonus, 1000, 'Test 9 advanceBonus preserved');
    // Deductions: 3000 PF + 3250 ER PF + 200 PT = 6450 -> Net 53550
    assertEqual(resolved.pf, 3000, 'Test 9 pf');
    assertEqual(resolved.employerPf, 3250, 'Test 9 employerPf');
    assertEqual(resolved.pt, 200, 'Test 9 pt');
    assertEqual(resolved.totalFixedDeductions, 6450, 'Test 9 totalFixedDeductions');
    assertEqual(resolved.netSalaryBeforeLop, 53550, 'Test 9 netSalaryBeforeLop');
    console.log('✓ Test 9 Passed: Unallocated amount excluded from Special Allowance by default and Employer PF inclusion verified');
  }

  // Test 10: Disabled Diwali Bonus in SalaryStructure overrides stale SalaryStructureMonth revision & keeps conveyance separate from specialAllowance
  {
    const resolved = resolveStructureComponents(
      {
        grossSalary: 50000,
        basicSalary: 30000,
        hra: 18400,
        conveyance: 1600,
        specialAllowance: 0,
        pfApplicable: false,
        employerPfApplicable: false,
        ptApplicable: true,
        ptAmount: 200,
        esicApplicable: false,
        diwaliBonusApplicable: false,
        diwaliBonusMonthlyDeduction: 2499,
      },
      {
        source: 'revision',
        grossSalary: 50000,
        basicDa: 30000,
        hra: 18400,
        conveyance: 1600,
        specialAllowance: 0,
        pfEmployee: 3000,
        pfEmployer: 3250,
        pt: 200,
        bonusMonthly: 2499,
      }
    );
    assertEqual(resolved.bonusMonthly, 0, 'Test 10 disabled diwaliBonusApplicable forces bonusMonthly to 0');
    assertEqual(resolved.pf, 0, 'Test 10 disabled pfApplicable forces pf to 0');
    assertEqual(resolved.employerPf, 0, 'Test 10 disabled employerPfApplicable forces employerPf to 0');
    assertEqual(resolved.specialAllowance, 0, 'Test 10 specialAllowance stays 0 even when conveyance is 1600');
    assertEqual(resolved.conveyance, 1600, 'Test 10 conveyance stays 1600');
    assertEqual(resolved.pt, 200, 'Test 10 PT is 200');
    assertEqual(resolved.totalFixedDeductions, 200, 'Test 10 totalFixedDeductions == 200');
    assertEqual(resolved.netSalaryBeforeLop, 49800, 'Test 10 netSalaryBeforeLop == 49800');
    console.log('✓ Test 10 Passed: Disabled Diwali Bonus/PF flags override stale revision rows & conveyance stays separate');
  }

  console.log('\nAll calculateCtcStructure unit tests passed successfully!\n');
}

runTests();

