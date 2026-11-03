import assert from 'node:assert/strict';
import { isValidSemver, parseSemver, compareSemver } from '../utils/semver.js';
import { AppVersionService } from '../services/appVersion.service.js';

async function runTests() {
  console.log('🧪 Starting App Version Management Test Suite...\n');

  // [Test 1] Semver validation
  console.log('[Test 1] Semantic Version Validation');
  assert.equal(isValidSemver('1.0.3'), true, '1.0.3 should be valid');
  assert.equal(isValidSemver('v1.0.5'), true, 'v1.0.5 should be valid');
  assert.equal(isValidSemver('2.1'), true, '2.1 should be valid');
  assert.equal(isValidSemver('1.0.4-beta.1'), true, '1.0.4-beta.1 should be valid');
  assert.equal(isValidSemver('invalid.ver'), false, 'invalid.ver should be invalid');
  assert.equal(isValidSemver('1.a.3'), false, '1.a.3 should be invalid');
  assert.equal(isValidSemver(''), false, 'empty string should be invalid');
  console.log('  ✓ Semver validation checks passed');

  // [Test 2] Semver comparison
  console.log('\n[Test 2] Semantic Version Comparison');
  // Installed 1.0.3 vs Minimum 1.0.5 => -1 (Block)
  assert.equal(compareSemver('1.0.3', '1.0.5'), -1, '1.0.3 < 1.0.5');
  // Installed 1.0.5 vs Minimum 1.0.5 => 0 (Allow)
  assert.equal(compareSemver('1.0.5', '1.0.5'), 0, '1.0.5 === 1.0.5');
  // Installed 1.0.6 vs Minimum 1.0.5 => 1 (Allow)
  assert.equal(compareSemver('1.0.6', '1.0.5'), 1, '1.0.6 > 1.0.5');
  // Major version precedence: 2.0.0 vs 1.9.9 => 1
  assert.equal(compareSemver('2.0.0', '1.9.9'), 1, '2.0.0 > 1.9.9');
  // Minor version precedence: 1.10.0 vs 1.9.0 => 1 (String compare would say 1.10 < 1.9!)
  assert.equal(compareSemver('1.10.0', '1.9.0'), 1, '1.10.0 > 1.9.0 (Numeric semver check)');
  assert.equal(compareSemver('1.9.0', '1.10.0'), -1, '1.9.0 < 1.10.0');
  console.log('  ✓ All semver comparison assertions passed (including 1.10.0 > 1.9.0)');

  // [Test 3] AppVersionService public getVersion
  console.log('\n[Test 3] Public Version Retrieval & Dynamic Evaluation');
  const androidConfig = await AppVersionService.getPublicVersion('ANDROID', '1.0.3');
  assert.ok(androidConfig.platform === 'ANDROID', 'Platform should be ANDROID');
  assert.ok(androidConfig.updateUrl.includes('play.google.com'), 'Update URL should point to Google Play');
  console.log(`  ✓ Android config retrieved: Latest=${androidConfig.latestVersion}, Min=${androidConfig.minimumSupportedVersion}`);
  console.log(`  ✓ Evaluated for client 1.0.3: isUpdateRequired=${androidConfig.isUpdateRequired}, isUpdateAvailable=${androidConfig.isUpdateAvailable}`);

  // [Test 4] Validation of Admin Updates
  console.log('\n[Test 4] Admin Update Validation');
  const dummyActor = { id: 'usr-admin-test', role: 'super_admin' };

  // Should reject invalid semver
  await assert.rejects(
    async () => {
      await AppVersionService.updateVersion(dummyActor, {
        platform: 'ANDROID',
        latestVersion: 'invalid',
        minimumSupportedVersion: '1.0.0',
        updateUrl: 'https://play.google.com/store/apps/details?id=com.cmk.hrms',
      });
    },
    /INVALID_SEMVER/,
    'Should reject invalid semver latestVersion'
  );

  // Should reject minimumSupportedVersion > latestVersion
  await assert.rejects(
    async () => {
      await AppVersionService.updateVersion(dummyActor, {
        platform: 'ANDROID',
        latestVersion: '1.0.2',
        minimumSupportedVersion: '1.0.5',
        updateUrl: 'https://play.google.com/store/apps/details?id=com.cmk.hrms',
      });
    },
    /SEMVER_RANGE_ERROR/,
    'Should reject minimumSupportedVersion > latestVersion'
  );

  // Should reject invalid updateUrl
  await assert.rejects(
    async () => {
      await AppVersionService.updateVersion(dummyActor, {
        platform: 'ANDROID',
        latestVersion: '1.0.5',
        minimumSupportedVersion: '1.0.0',
        updateUrl: 'ftp://invalid-url',
      });
    },
    /INVALID_URL/,
    'Should reject non-http/https URL'
  );

  console.log('  ✓ Input validation checks successfully rejected invalid configs');

  console.log('\n🎉 ALL APP VERSION MANAGEMENT BACKEND TESTS PASSED!\n');
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});

