// Markdown report renderer.

export function renderMarkdown(analysis, { maxSignatures = 3 } = {}) {
  const L = [];
  L.push('# Flaky Test Triage Report');
  L.push('');
  L.push(`- Runs analyzed: **${analysis.runCount}**`);
  L.push(`- Tests observed: **${analysis.testCount}**`);
  L.push(`- Flaky tests: **${analysis.flakyTests.length}**`);
  L.push(`- Quarantine candidates (fail rate ≥ ${analysis.threshold * 100}% with mixed results): **${analysis.quarantineList.length}**`);
  L.push('');

  if (analysis.flakyTests.length === 0) {
    L.push('No flaky tests detected. 🎉');
    return L.join('\n') + '\n';
  }

  L.push('| Test | Fail rate | Seen | Failed | Top failure signatures |');
  L.push('|---|---|---|---|---|');
  for (const t of analysis.flakyTests) {
    const sigs = t.signatures.slice(0, maxSignatures)
      .map((s) => `${s.count}× \`${escapeCell(s.sig)}\``)
      .join('<br>') || '(no message)';
    L.push(`| ${escapeCell(t.name)} | ${(t.failRate * 100).toFixed(0)}% | ${t.runsSeen} | ${t.failed} | ${sigs} |`);
  }

  if (analysis.quarantineList.length > 0) {
    L.push('');
    L.push('## Quarantine list');
    L.push('');
    L.push('```');
    for (const t of analysis.quarantineList) L.push(t.name);
    L.push('```');
  }
  return L.join('\n') + '\n';
}

function escapeCell(s) {
  return String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}
