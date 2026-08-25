# Research basis (dodge cycle-4)

Full cited log: rd_engine/research/dodge-cycle4-research-log.md

Key findings actually fetched:
- HN Algolia item 46967724 "Ask HN: How do you manage flaky E2E tests at scale?" — commenters describe kill-or-fix dilemmas, custom retry hacks, selector caching workarounds.
- HN Algolia query "CI flaky tests tool" surfaced commercial interest (Playwright flaky-test design-partner post).
- npm registry checks: `flaky-test-detector@0.1.0` exists (minimal); no jest-/playwright-specific flaky triage tools found under checked names.
- Rejected niches: TS env validation (saturated on GitHub Search), OpenAPI mocks (busy), webhooks (prior HookDoctor cycle).

Reddit public JSON returned HTTP 403 (blocked) — source dropped, not worked around.
