import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const bin = path.join(__dirname, '..', 'bin', 'flaketrack.js');

function tmpdir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'flaketrack-e2e-'));
}

function runCli(args, cwd) {
  // list args + timeout per security review convention; no shell interpolation
  return execFileSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8', timeout: 15000 });
}

test('e2e: ingest two jest runs then report flags the flaky test and gates exit code', () => {
  const dir = tmpdir();
  const runA = {
    numTotalTests: 2,
    testResults: [{
      name: 'tests/pay.test.js',
      assertionResults: [
        { ancestorTitles: [], title: 'stable test', status: 'passed' },
        { ancestorTitles: [], title: 'racy test', status: 'passed' },
      ],
    }],
  };
  const runB = JSON.parse(JSON.stringify(runA));
  runB.testResults[0].assertionResults[1] = {
    ancestorTitles: [], title: 'racy test', status: 'failed',
    failureMessages: ['TimeoutError: element not visible at page.click'],
  };
  fs.writeFileSync(path.join(dir, 'runA.json'), JSON.stringify(runA));
  fs.writeFileSync(path.join(dir, 'runB.json'), JSON.stringify(runB));

  const histDir = path.join(dir, '.flaketrack');
  const out = runCli(['ingest', 'runA.json', '--run-id', 'ci-100', '--history', '.flaketrack/history.jsonl'], dir);
  assert.match(out, /stored 2 records/);
  runCli(['ingest', 'runB.json', '--run-id', 'ci-101', '--history', '.flaketrack/history.jsonl'], dir);

  const reportPath = path.join(dir, 'report.md');
  runCli(['report', '--out', 'report.md', '--max-fail-rate', '0.9', '--history', '.flaketrack/history.jsonl'], dir);
  const report = fs.readFileSync(reportPath, 'utf8');
  assert.match(report, /Runs analyzed: \*\*2\*\*/);
  assert.match(report, /racy test/);
  assert.match(report, /TimeoutError/);
  assert.ok(fs.existsSync(histDir));

  // Gate mode: max-fail-rate 0 should exit nonzero because racy test fails 50%
  let gated = false;
  try {
    runCli(['report', '--max-fail-rate', '0', '--history', '.flaketrack/history.jsonl'], dir);
  } catch (e) {
    gated = e.status === 2;
  }
  assert.equal(gated, true, 'expected exit code 2 from fail-rate gate');
});

test('e2e: playwright fixtures ingest cleanly and clean history reports zero flakes', () => {
  const dir = tmpdir();
  fs.copyFileSync(
    path.join(__dirname, 'fixtures', 'playwright-sample.json'),
    path.join(dir, 'pw.json'),
  );
  const out = runCli(['ingest', 'pw.json', '--run-id', 'pw-1', '--history', 'h.jsonl'], dir);
  assert.match(out, /\(playwright, 2 tests\)/);
  const rep = runCli(['report', '--history', 'h.jsonl'], dir);
  assert.match(rep, /No flaky tests detected/);
});

test('cli exits 1 on unreadable input file', () => {
  const dir = tmpdir();
  let code = 0;
  try {
    runCli(['ingest', 'missing.json'], dir);
  } catch (e) {
    code = e.status;
  }
  assert.equal(code, 1);
});
