// Flake history store: append-only JSONL of normalized run records.
// One line per test per run: { runId, ts, ...record }. Local file only — no network.

import fs from 'node:fs';
import path from 'node:path';

export function loadHistory(file) {
  if (!fs.existsSync(file)) return [];
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);
  const out = [];
  for (const line of lines) {
    try {
      out.push(JSON.parse(line));
    } catch {
      // tolerate truncated last line from an interrupted write
    }
  }
  return out;
}

export function appendRun(file, runId, ts, records) {
  const dir = path.dirname(file);
  if (dir && !fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const payload = records
    .map((r) => JSON.stringify({ runId, ts, ...r }))
    .join('\n');
  fs.appendFileSync(file, payload + '\n', 'utf8');
  return records.length;
}
