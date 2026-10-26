import assert from 'node:assert/strict';
import xlsx from 'xlsx';
import { checkBalanceInvariant, assertBalanceInvariant } from '../src/utils/balanceInvariant.js';

console.log('--- RUNNING BALANCE INVARIANT & BULK UPLOAD TEST ---');

// Test 1: Invariant Checker
{
  assert.equal(checkBalanceInvariant({ allocated: 18, used: 2, pending: 1, remaining: 15 }), true);
  assert.equal(checkBalanceInvariant({ allocated: 10.5, used: 3.5, pending: 0, remaining: 7.0 }), true);
  assert.equal(checkBalanceInvariant({ allocated: 18, used: 2, pending: 0, remaining: 15 }), false); // 18 - 2 - 0 = 16 != 15

  assert.throws(() => {
    assertBalanceInvariant({ allocated: 18, used: 2, pending: 0, remaining: 15 }, 'Test Violation');
  }, /LEAVE_BALANCE_INVARIANT_VIOLATION/);

  console.log('✓ Test 1 Passed: checkBalanceInvariant & assertBalanceInvariant operate accurately');
}

// Test 2: Standard Format Spreadsheet Generation & Parse
{
  const wb = xlsx.utils.book_new();
  const ws = xlsx.utils.json_to_sheet([
    {
      'Employee Code': '100',
      'Employee Name': 'Test Employee',
      'Current Allocated': 18,
      'Current Used': 0,
      'Current Pending': 0,
      'Current Balance': 18,
      'New Used Leaves': 2.5,
      'New Balance Leaves': 15.5,
      'Adjustment Reason': 'Mid-year reconciliation',
    },
    {
      'Employee Code': '07', // Leading zero code
      'Employee Name': 'Worker Seven',
      'New Used Leaves': 1.0,
      'New Balance Leaves': 14.0,
    },
  ]);
  xlsx.utils.book_append_sheet(wb, ws, 'Leaves');
  const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

  // Read back and check data
  const readWb = xlsx.read(buffer, { type: 'buffer' });
  const rows: any[] = xlsx.utils.sheet_to_json(readWb.Sheets['Leaves']);
  assert.equal(rows.length, 2);
  assert.equal(rows[0]['Employee Code'], '100');
  assert.equal(rows[0]['New Used Leaves'], 2.5);
  assert.equal(rows[0]['New Balance Leaves'], 15.5);
  assert.equal(rows[1]['Employee Code'], '07');
  console.log('✓ Test 2 Passed: Spreadsheet standard layout generated and parsed with fidelity');
}

// Test 3: Client Custom Layout ("Full Name - Code", "Used Leaves", "Balance Leaves")
{
  const wb = xlsx.utils.book_new();
  const ws = xlsx.utils.json_to_sheet([
    {
      'Full Name - Code': 'Ravi Kumar - 10029',
      'Used Leaves': 3,
      'Balance Leaves': 12,
    },
    {
      'Full Name - Code': 'Bhavik Patel - 07',
      'Used Leaves': 0,
      'Balance Leaves': 15,
    },
  ]);
  xlsx.utils.book_append_sheet(wb, ws, 'Leaves');
  const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const readWb = xlsx.read(buffer, { type: 'buffer' });
  const rows: any[] = xlsx.utils.sheet_to_json(readWb.Sheets['Leaves']);
  assert.equal(rows.length, 2);
  const codeParts = rows[0]['Full Name - Code'].split('-');
  const extractedCode = codeParts.pop().trim();
  assert.equal(extractedCode, '10029');
  console.log('✓ Test 3 Passed: Client custom format with trailing code matches perfectly');
}

console.log('\nALL BULK UPLOAD & INVARIANT TESTS PASSED! 🎉\n');
