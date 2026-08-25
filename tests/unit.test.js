import test from 'node:test';
import assert from 'node:assert/strict';
import { detectAndParse, parseJest, parsePlaywright } from '../src/parse.js';
import { signature } from '../src/analyze.js';
import { renderMarkdown } from '../src/report.js';

test('jest parser flattens assertionResults', () => {
  const recs = parseJest({
    testResults: [{
      name: 'tests/a.test.js',
      assertionResults: [
        { ancestorTitles: ['login'], title: 'accepts token', status: 'passed', duration: 12 },
        { ancestorTitles: ['login'], title: 'rejects bad token', status: 'failed', failureMessages: ['Expected 401 got 500'] },
      ],
    }],
  });
  assert.equal(recs.length, 2);
  assert.equal(recs[0].name, 'login > accepts token');
  assert.equal(recs[1].status, 'failed');
  assert.match(recs[1].failureMessage, /401/);
});

test('playwright parser walks nested suites and takes worst retry outcome', () => {
  const recs = parsePlaywright({
    suites: [{
      title: 'checkout.spec.ts',
      specs: [{
        title: 'completes purchase',
        tests: [{ results: [{ status: 'failed', duration: 300, error: { message: 'Timeout 30000ms' } }] }],
      }],
      suites: [{
        title: 'nested',
        specs: [{ title: 'inner spec', tests: [{ results: [{ status: 'passed', duration: 5 }] }] }],
      }],
    }],
  });
  assert.equal(recs.length, 2);
  assert.equal(recs[0].name, 'completes purchase');
  assert.equal(recs[0].suite, 'checkout.spec.ts');
  assert.equal(recs[1].suite, 'checkout.spec.ts > nested');
  assert.equal(recs[0].status, 'failed');
});

test('detector picks playwright format', () => {
  const { format } = detectAndParse({ suites: [] });
  assert.equal(format, 'playwright');
});

test('detector rejects unknown format', () => {
  assert.throws(() => detectAndParse({ hello: true }), /Unrecognized/);
});

test('signature strips paths, line numbers, and digits for clustering', () => {
  const a = signature('Error at C:\\repo\\src\\x.ts:42:10 expected 3 items');
  const b = signature('Error at C:\\repo\\src\\x.ts:99:77 expected 17 items');
  assert.equal(a, b);
  assert.ok(!a.includes('42'));
});

test('signature handles empty message', () => {
  assert.equal(signature(''), 'no-error');
});

test('markdown report renders flaky table and quarantine list', () => {
  const md = renderMarkdown({
    runCount: 2, testCount: 3,
    flakyTests: [{ name: 'flaky one', failRate: 0.5, runsSeen: 4, failed: 2, signatures: [{ sig: 'Timeout <n>', count: 2 }] }],
    quarantineList: [{ name: 'flaky one' }],
    threshold: 0.2, tests: [],
  });
  assert.match(md, /Flaky Test Triage Report/);
  assert.match(md, /\| flaky one \| 50%/);
  assert.match(md, /## Quarantine list/);
});
