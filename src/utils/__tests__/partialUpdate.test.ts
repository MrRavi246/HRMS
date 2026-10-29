import {
  isEqualNormalized,
  getDiffPayload,
  isFormDirty,
  getDirtyFieldMap,
  getChangedKeys,
} from '../partialUpdate';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${msg}`);
  }
  console.log(`✔ Passed: ${msg}`);
}

console.log('=== RUNNING PARTIAL UPDATE & DIFF UNIT TESTS ===\n');

// 1. Equal normalization
assert(isEqualNormalized('Hello', 'Hello'), 'Identical strings match');
assert(isEqualNormalized(' Hello ', 'Hello', { trimStrings: true }), 'Trimmed strings match');
assert(!isEqualNormalized(' Hello ', 'Hello', { trimStrings: false }), 'Untrimmed strings differ');
assert(isEqualNormalized(null, undefined), 'null and undefined match');
assert(isEqualNormalized('', null, { normalizeEmptyStrings: true }), 'Empty string matches null when normalized');
assert(!isEqualNormalized('', null, { normalizeEmptyStrings: false }), 'Empty string differs from null strictly');
assert(isEqualNormalized(42, 42), 'Numbers match');
assert(isEqualNormalized(true, true), 'Booleans match');
assert(!isEqualNormalized(true, false), 'Different booleans differ');

// 2. Date normalization
assert(
  isEqualNormalized(new Date('2026-05-01T00:00:00Z'), '2026-05-01'),
  'Date object matches YYYY-MM-DD string'
);
assert(
  isEqualNormalized('2026-05-01T00:00:00.000Z', '2026-05-01'),
  'ISO timestamp matches date-only prefix'
);

// 3. Array & Object normalization
assert(isEqualNormalized([1, 2, 3], [1, 2, 3]), 'Arrays match');
assert(!isEqualNormalized([1, 2], [1, 2, 3]), 'Different length arrays differ');
assert(
  isEqualNormalized({ a: 'foo', b: 10 }, { b: 10, a: 'foo' }),
  'Objects with different key orders match'
);

// 4. Dirty field tracking & Diff generation
const original = {
  name: 'Rahul',
  email: 'rahul@example.com',
  phone: '9876543210',
  city: 'Rajkot',
  status: 'active',
  joiningDate: '2026-01-15',
};

// Case A: User changes only phone number
const modifiedPhone = {
  ...original,
  phone: '9999999999',
};
const diffA = getDiffPayload(modifiedPhone, original);
console.log('Case A Diff:', diffA);
assert(Object.keys(diffA).length === 1, 'Only 1 field in diff');
assert(diffA.phone === '9999999999', 'Diff contains only modified phone number');
assert(diffA.name === undefined, 'Name is untouched');
assert(diffA.email === undefined, 'Email is untouched');
assert(isFormDirty(modifiedPhone, original), 'Form is marked dirty');

// Case B: User modifies field then reverts to original value
const reverted = {
  ...original,
  phone: '9999999999', // User typed this
};
reverted.phone = '9876543210'; // User reverted it back
const diffB = getDiffPayload(reverted, original);
assert(Object.keys(diffB).length === 0, 'Reverted field produces empty diff');
assert(!isFormDirty(reverted, original), 'Reverted form is not dirty');

// Case C: Clearing an optional field
const clearedCity = {
  ...original,
  city: '',
};
const diffC = getDiffPayload(clearedCity, original);
assert(diffC.city === '', 'Explicitly cleared field is present in diff');

// Case D: Multiple changes
const multiChanges = {
  ...original,
  phone: '9111111111',
  city: 'Ahmedabad',
};
const diffD = getDiffPayload(multiChanges, original);
const dirtyMapD = getDirtyFieldMap(multiChanges, original);
assert(Object.keys(diffD).length === 2, '2 fields changed');
assert(dirtyMapD.phone === true && dirtyMapD.city === true, 'Dirty map correctly reflects both changed fields');
assert(!dirtyMapD.name && !dirtyMapD.email, 'Unchanged fields are not dirty in map');

console.log('\n=============================================');
console.log('🎉 ALL PARTIAL UPDATE UNIT TESTS PASSED 100%!');
console.log('=============================================');

