import { calculateCtcStructure } from '../ctcCalculator.service.js';

function assertEqual(actual: any, expected: any, desc: string) {
  if (actual !== expected) {
    throw new Error(`Assertion failed for ${desc}: expected ${expected}, got ${actual}`);
  }
}

function runTests() {
  console.log('Running calculateCtcStructure unit tests...\n');

  // Acceptance Test 1: Fake employee C=60000, B=36000, bonusAnnual=0
  {
    const res = calculateCtcStructure({ monthlyCtc: 60000, basicDa: 36000, bonusAnnual: 0 });
    assertEqual(res.monthlyCtc, 60000, 'Test 1 monthlyCtc');
    assertEqual(res.basicDa, 36000, 'Test 1 basicDa');
    assertEqual(res.bonusMonthly, 0, 'Test 1 bonusMonthly');
    assertEqual(res.pfEmployer, 3250, 'Test 1 pfEmployer');
    assertEqual(res.employerContribution, 3250, 'Test 1 employerContribution');
    assertEqual(res.grossSalary, 56750, 'Test 1 grossSalary');
    assertEqual(res.hra, 20750, 'Test 1 hra');
    assertEqual(res.pfEmployee, 3000, 'Test 1 pfEmployee');
    assertEqual(res.pt, 200, 'Test 1 pt');
    assertEqual(res.totalDeductions, 3200, 'Test 1 totalDeductions');
    assertEqual(res.netSalary, 53550, 'Test 1 netSalary');
    assertEqual(res.yearlyCtc, 720000, 'Test 1 yearlyCtc');
    assertEqual(res.identityCheck, true, 'Test 1 identityCheck');
    const bif = res.bifurcation.netSalary + res.bifurcation.pfTotal + res.bifurcation.pt + res.bifurcation.bonusMonthly + res.bifurcation.esicTotal;
    assertEqual(bif, 60000, 'Test 1 bifurcation sum');
    console.log('✓ Acceptance Test 1 Passed: C=60000, B=36000, bonus=0 -> Net 53550, Gross 56750, HRA 20750');
  }

  // Acceptance Test 2: bonusAnnual=12000 (monthly 1000)
  {
    const res = calculateCtcStructure({ monthlyCtc: 60000, basicDa: 36000, bonusAnnual: 12000 });
    assertEqual(res.bonusMonthly, 1000, 'Test 2 bonusMonthly');
    assertEqual(res.employerContribution, 4250, 'Test 2 employerContribution');
    assertEqual(res.grossSalary, 55750, 'Test 2 grossSalary');
    assertEqual(res.hra, 19750, 'Test 2 hra');
    assertEqual(res.totalDeductions, 3200, 'Test 2 totalDeductions');
    assertEqual(res.netSalary, 52550, 'Test 2 netSalary');
    assertEqual(res.identityCheck, true, 'Test 2 identityCheck');
    console.log('✓ Acceptance Test 2 Passed: bonusAnnual 12000 -> Gross 55750, HRA 19750, Net 52550');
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
    assertEqual(res.grossSalary, 27660, 'Test 3 grossSalary');
    assertEqual(res.hra, 9660, 'Test 3 hra');
    assertEqual(res.pt, 200, 'Test 3 pt');
    assertEqual(res.totalDeductions, 2360, 'Test 3 totalDeductions (2160 + 200)');
    assertEqual(res.netSalary, 25300, 'Test 3 netSalary (27660 - 2360)');
    assertEqual(res.identityCheck, true, 'Test 3 identityCheck');
    console.log('✓ Test 3 Passed: Basic < 25000 -> PF 12% (2160) & Employer PF 13% (2340), Net 25300');
  }

  // Test 4: gross < 12000 (no PT)
  {
    const res = calculateCtcStructure({ monthlyCtc: 10000, basicDa: 6000, bonusAnnual: 0 });
    // B = 6000
    // P = 6000 * 0.12 = 720
    // E = 6000 * 0.13 = 780
    // provGross = 10000 - 780 = 9220 <= 21000 -> ESIC applies
    // employerEsic = round(9220 * 0.0325) = 300
    // employeeEsic = round(9220 * 0.0075) = 69
    // employerContribution = 780 + 300 = 1080
    // G = 10000 - 1080 = 8920
    // PT = G < 12000 ? 0
    assertEqual(res.pt, 0, 'Test 4 PT is 0 for gross < 12000');
    assertEqual(res.identityCheck, true, 'Test 4 identityCheck');
    console.log('✓ Test 4 Passed: Gross < 12000 -> PT = 0');
  }

  // Test 5: B > G error
  {
    let threw = false;
    try {
      calculateCtcStructure({ monthlyCtc: 20000, basicDa: 25000 });
    } catch (err: any) {
      threw = true;
      assertEqual(err.message, 'Basic+DA exceeds gross', 'Test 5 error message');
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

  console.log('\nAll 6 calculateCtcStructure unit tests passed successfully!\n');
}

runTests();

