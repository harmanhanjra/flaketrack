# Spec (5 lines)

1. Problem: teams can't see which E2E/unit tests flake, how often, or why — they re-run blindly or delete tests.
2. User: JS/TS developers and CI maintainers using Jest/Vitest/Playwright.
3. Solution shape: zero-dep CLI — ingest report JSONs across runs -> JSONL history -> markdown triage report with failure-signature clusters, quarantine list, and a --max-fail-rate CI exit gate.
4. Why now: active 2026 HN pain discussion; npm ecosystem gap.
5. Done: all three formats parsed from fixtures, >=2 runs aggregated into report, gate exits 2 over threshold, 10/10 tests pass, audit clean.
