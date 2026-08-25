// CLI: flaketrack ingest <report.json...> [--history .flaketrack/history.jsonl] [--threshold 0.2]
//      flaketrack report [--history ...] [--out report.md] [--max-fail-rate N]
// Exit codes: 0 ok; 1 usage/IO error; 2 report mode found tests over --max-fail-rate (CI gate).

import fs from 'node:fs';
import { detectAndParse } from './parse.js';
import { appendRun, loadHistory } from './store.js';
import { analyze } from './analyze.js';
import { renderMarkdown } from './report.js';

function parseArgs(argv) {
  const args = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        args.flags[key] = next;
        i++;
      } else {
        args.flags[key] = true;
      }
    } else {
      args._.push(a);
    }
  }
  return args;
}

export function run(argv) {
  const args = parseArgs(argv);
  const cmd = args._[0];
  const historyFile = args.flags.history || '.flaketrack/history.jsonl';

  try {
    if (cmd === 'ingest') {
      const files = args._.slice(1);
      if (files.length === 0) {
        console.error('usage: flaketrack ingest <report.json...>');
        process.exit(1);
      }
      const runId = args.flags['run-id'] || `run-${Date.now()}`;
      const ts = new Date().toISOString();
      let n = 0;
      for (const f of files) {
        // Path is used only for local file reads — no URL fetch, no shell.
        const json = JSON.parse(fs.readFileSync(f, 'utf8'));
        const { format, records } = detectAndParse(json);
        n += appendRun(historyFile, runId, ts, records);
        console.log(`ingested ${f} (${format}, ${records.length} tests)`);
      }
      console.log(`stored ${n} records under ${runId}`);
      return;
    }

    if (cmd === 'report') {
      const history = loadHistory(historyFile);
      if (history.length === 0) {
        console.error(`no history at ${historyFile}; run "flaketrack ingest" first`);
        process.exit(1);
      }
      const threshold = Number(args.flags.threshold ?? 0.2);
      const analysis = analyze(history, { threshold: Number.isFinite(threshold) ? threshold : 0.2 });
      const md = renderMarkdown(analysis);
      if (args.flags.out) {
        fs.writeFileSync(String(args.flags.out), md, 'utf8');
        console.log(`wrote ${args.flags.out}`);
      } else {
        process.stdout.write(md);
      }
      const maxFailRate = args.flags['max-fail-rate'];
      if (maxFailRate != null) {
        const limit = Number(maxFailRate);
        const worst = Math.max(...analysis.tests.map((t) => t.failRate), 0);
        if (worst > limit) {
          console.error(`fail-rate gate: worst test fail rate ${(worst * 100).toFixed(0)}% exceeds limit ${(limit * 100).toFixed(0)}%`);
          process.exit(2);
        }
      }
      return;
    }

    console.error('usage: flaketrack <ingest|report> [options]');
    process.exit(1);
  } catch (err) {
    console.error(`flaketrack: ${err.message}`);
    process.exit(1);
  }
}
