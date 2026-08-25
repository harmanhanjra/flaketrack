// Parsers: normalize Jest, Vitest, and Playwright JSON test output into a common record shape.
// Record: { suite, name, status: 'passed'|'failed'|'skipped', durationMs, failureMessage }
// Zero dependencies by design (Phase 3: minimal architecture).

function normStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (['passed', 'pass', 'ok'].includes(s)) return 'passed';
  if (['failed', 'fail', 'timedout', 'interrupted'].includes(s)) return 'failed';
  return 'skipped';
}

export function parseJest(json) {
  const out = [];
  for (const tr of json.testResults || []) {
    const suite = tr.name || tr.testFilePath || '(unknown suite)';
    for (const a of tr.assertionResults || []) {
      out.push({
        suite,
        name: (a.ancestorTitles || []).concat(a.title || []).join(' > ') || a.fullName || '(unknown test)',
        status: normStatus(a.status),
        durationMs: a.duration ?? null,
        failureMessage: Array.isArray(a.failureMessages) ? a.failureMessages.join('\n') : (a.failureMessages || ''),
      });
    }
  }
  return out;
}

export function parseVitest(json) {
  const out = [];
  for (const tr of json.testResults || []) {
    const suite = tr.name || '(unknown suite)';
    for (const a of tr.assertionResults || []) {
      out.push({
        suite,
        name: (a.ancestorTitles || []).concat(a.title || []).join(' > ') || a.fullName || '(unknown test)',
        status: normStatus(a.status),
        durationMs: a.duration ?? null,
        failureMessage: Array.isArray(a.failureMessages) ? a.failureMessages.join('\n') : '',
      });
    }
  }
  return out;
}

export function parsePlaywright(json) {
  const out = [];
  for (const s of json.suites || []) {
    walkSuite(s, [], out);
  }
  return out;
}

function walkSuite(suite, ancestors, out) {
  const title = suite.title || '(suite)';
  const nextAncestors = ancestors.concat(title);
  for (const spec of suite.specs || []) {
    // A spec may have multiple tests (retries/projects); take the worst outcome.
    let rec = null;
    for (const t of spec.tests || []) {
      for (const r of t.results || []) {
        const st = normStatus(r.status);
        if (!rec || (st === 'failed') ) {
          rec = {
            suite: nextAncestors.join(' > ') || '(unknown suite)',
            name: spec.title || '(unknown test)',
            status: st,
            durationMs: r.duration ?? null,
            failureMessage: (r.error && (r.error.message || '')) || '',
          };
        }
      }
    }
    if (rec) out.push(rec);
  }
  for (const child of suite.suites || []) walkSuite(child, nextAncestors, out);
}

const DETECTORS = [
  ['playwright', parsePlaywright, (j) => Array.isArray(j?.suites)],
  ['vitest', parseVitest, (j) => Array.isArray(j?.testResults) && j.numTotalTests == null],
  ['jest', parseJest, (j) => Array.isArray(j?.testResults) && j.numTotalTests != null],
];

export function detectAndParse(json) {
  for (const [name, fn, match] of DETECTORS) {
    try {
      if (match(json)) return { format: name, records: fn(json) };
    } catch {
      // fall through to next detector
    }
  }
  throw new Error('Unrecognized report format: expected Jest/Vitest JSON or Playwright HTML-report JSON');
}
