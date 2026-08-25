// Analysis: per-test flake stats + failure-signature classification + quarantine list.

// Reduce a stack trace / error message to a stable signature: strip paths,
// line:col numbers, hex ids, and numbers so similar failures cluster together.
export function signature(failureMessage) {
  const msg = String(failureMessage || '').trim();
  if (!msg) return 'no-error';
  return msg
    .split('\n')[0]
    .replace(/\x1b\[[0-9;]*m/g, '')      // ANSI colors
    .replace(/(at\s+)?[A-Za-z]:\\[^\s"']+/g, '<path>')  // win paths
    .replace(/(\/[\w.-]+){2,}/g, '<path>')              // posix paths
    .replace(/:\d+(:\d+)?/g, ':<line>')
    .replace(/0x[0-9a-f]+/gi, '0x<hex>')
    .replace(/\d+/g, '<n>')
    .slice(0, 160);
}

export function analyze(history, { threshold = 0.2 } = {}) {
  // group by suite > name
  const byTest = new Map();
  for (const r of history) {
    const key = `${r.suite}::${r.name}`;
    if (!byTest.has(key)) byTest.set(key, []);
    byTest.get(key).push(r);
  }

  const tests = [];
  for (const [key, runs] of byTest) {
    const total = runs.length;
    const failed = runs.filter((r) => r.status === 'failed').length;
    const passed = runs.filter((r) => r.status === 'passed').length;
    // A flake: has BOTH passes and fails in observed history.
    const isFlaky = passed > 0 && failed > 0;
    const failRate = total ? failed / total : 0;
    const sigs = {};
    for (const r of runs) {
      if (r.status !== 'failed') continue;
      const s = signature(r.failureMessage);
      sigs[s] = (sigs[s] || 0) + 1;
    }
    tests.push({
      key,
      suite: runs[0].suite,
      name: runs[0].name,
      runsSeen: total,
      failed,
      passed,
      failRate: Math.round(failRate * 1000) / 1000,
      flaky: isFlaky,
      quarantine: isFlaky && failRate >= threshold,
      signatures: Object.entries(sigs)
        .sort((a, b) => b[1] - a[1])
        .map(([sig, count]) => ({ sig, count })),
    });
  }
  tests.sort((a, b) => b.failRate - a.failRate || a.key.localeCompare(b.key));

  return {
    runCount: new Set(history.map((r) => r.runId)).size,
    testCount: tests.length,
    flakyTests: tests.filter((t) => t.flaky),
    quarantineList: tests.filter((t) => t.quarantine),
    tests,
    threshold,
  };
}
