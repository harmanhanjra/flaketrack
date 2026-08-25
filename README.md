# flaketrack

Zero-dependency CLI for flaky-test triage in JavaScript/TypeScript projects.
Ingest Jest, Vitest, or Playwright JSON test reports across multiple CI runs,
then produce a markdown triage report: which tests flake, how often, with what
clustered failure signatures — plus a quarantine list and a CI exit-code gate.

## Why

Flaky E2E tests are an active pain point ("Ask HN: How do you manage flaky E2E
tests at scale?" — https://news.ycombinator.com/item?id=46967724): teams
re-run blindly or delete tests because they can't see per-test flake history.
Existing npm tooling is nascent (`flaky-test-detector@0.1.0` at time of
writing). Full research log: `docs/RESEARCH.md`.

## Install & run

No dependencies. Requires Node ≥ 18.

```bash
node bin/flaketrack.js ingest run-100.json run-101.json --run-id ci-101
node bin/flaketrack.js report                 # prints markdown to stdout
node bin/flaketrack.js report --out report.md # writes file
```

In CI, gate merges on worst flake rate:

```bash
flaketrack report --max-fail-rate 0.1   # exit 2 if any test exceeds 10% fail rate
```

Typical wiring: after each CI run, upload the test-report JSON artifact and
`flaketrack ingest` it into a committed or cached `.flaketrack/history.jsonl`.

## How it works

- **parse.js** auto-detects Jest vs Vitest vs Playwright JSON and normalizes
  to `{suite, name, status, durationMs, failureMessage}` records.
- **store.js** appends records as JSONL (one line per test per run; tolerates a
  truncated final line from interrupted writes).
- **analyze.js** groups by test, marks a test *flaky* when its history contains
  both passes and failures, reduces error messages to stable signatures
  (paths/line numbers/numbers stripped) so related failures cluster, and flags
  quarantine candidates (fail rate ≥ `--threshold`, default 0.2).
- **report.js** renders markdown. Exit codes: 0 ok · 1 usage/IO error ·
  2 `--max-fail-rate` gate tripped.

## Test results

Node built-in test runner (`npm test`). Last full run:

```
ok 1..3  e2e (real CLI subprocess: ingest→report, playwright fixture, bad-input exit code)
ok 4..10 unit (parsers, detector, signature clustering, report rendering)
# tests 10 / # pass 10 / # fail 0   (exit 0)
```

## Known limitations

- History is a single local JSONL file — no remote storage or concurrency lock;
  one writer at a time.
- Playwright parsing takes the worst outcome across retries/projects rather
  than tracking them separately.
- Signature clustering is heuristic (first error line, normalized); distinct
  failures with identical first lines will merge.
- No vitest/playwright version matrix tested beyond the JSON shapes above.

## Security audit summary

Self-audit by the authoring agent using `npm audit` + manual review — not a
substitute for independent review before production use.

- `npm audit`: **0 vulnerabilities** (zero runtime dependencies).
- No network calls anywhere in `src/`; input paths are read-only local files.
- No shell execution from library code; e2e tests use `execFileSync` with a
  fixed arg list and timeout only.
- No secrets, no env handling, no auth surfaces; history/report files inherit
  your working directory's permissions.

Open risks: a maliciously crafted report JSON could embed huge strings that
inflate the history file (no size cap yet); report output is markdown but test
names/error text are escaped only for table cells — don't render it as HTML
without sanitizing first.

## If continued

- GitHub Action wrapper (ingest on schedule, PR comment with report)
- Per-signature trend charts; retry-aware Playwright history
- Remote history backend (S3/GCS) with advisory locking

## License

MIT
