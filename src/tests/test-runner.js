/**
 * Zero-dependency Automated Test Runner
 * Executes all critical business workflow test suites
 */

const suites = [
  require('./reservations.test'),
  require('./pricing-history.test'),
  require('./checkin-checkout.test'),
  require('./billing-folio.test'),
  require('./housekeeping.test'),
  require('./rbac.test')
];

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

console.log('================================================================');
console.log('🧪  RUNNING HOTEL MANAGEMENT SYSTEM AUTOMATED TEST SUITE');
console.log('================================================================\n');

const startTime = Date.now();

for (const suite of suites) {
  console.log(`▶ Suite: ${suite.name}`);
  for (const test of suite.tests) {
    totalTests++;
    try {
      test.fn();
      passedTests++;
      console.log(`  ✓ ${test.description}`);
    } catch (err) {
      failedTests++;
      console.error(`  ✗ ${test.description}`);
      console.error(`    Error: ${err.message}\n`);
    }
  }
  console.log('');
}

const duration = Date.now() - startTime;

console.log('================================================================');
console.log(`TEST SUMMARY: ${passedTests}/${totalTests} Passed (${failedTests} Failed) in ${duration}ms`);
if (failedTests === 0) {
  console.log('🎉 ALL OPERATIONAL AND BUSINESS INTEGRITY TESTS PASSED!');
} else {
  console.log('⚠️ SOME TESTS FAILED. PLEASE REVIEW OUTPUT ABOVE.');
  process.exit(1);
}
console.log('================================================================\n');
