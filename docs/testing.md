# Testing

## Automated test cases

Six predefined cases live in `src/data/testCases.ts` and can be run two ways:

- **In the app:** open the *Testing* page and click "Run all tests." Each case shows expected vs. actual risk level/category and a PASS/FAIL badge.
- **From the terminal:** `npm run verify` runs the same cases (plus a few edge cases) outside the UI via `scripts/verify.ts`.

| # | Test | Input type | Expected level | Expected category |
|---|---|---|---|---|
| 1 | Fake lottery / reward scam | Message | CRITICAL | Phishing |
| 2 | Fake job offer requesting registration fee | Job Offer | HIGH | Fake Job Offer |
| 3 | UPI payment scam | Payment Request | CRITICAL | Payment / UPI Fraud |
| 4 | Bank phishing message requesting OTP | Message | CRITICAL | Phishing |
| 5 | Normal legitimate message | Message | LOW | Uncategorized / Likely Legitimate |
| 6 | Suspicious URL | Website URL | HIGH | Malicious Link |

**Current result: 6 / 6 passing.**

## Edge cases verified

Run as part of `npm run verify`:

- **Empty input** — returns a 0/LOW result with zero indicators rather than throwing or fabricating a verdict.
- **Extremely long input** (5,000+ characters plus scam language) — the textarea clamps to 6,000 characters; the engine still runs and correctly escalates to CRITICAL when scam language is present.
- **Malformed URL** (not a parseable URL at all) — `analyzeURL()` catches the parse failure, reports "URL could not be parsed" as an issue, and returns a LOW-confidence result instead of crashing or falsely claiming safety.

## Manual verification performed before delivery

- `npm run build` — TypeScript compiles with zero errors, Vite production build succeeds.
- `npx oxlint` — 0 errors (one harmless fast-refresh warning unrelated to functionality).
- Dashboard, Analyzer, History, Analytics, Testing, Design Thinking, and About pages all route correctly via React Router.
- History persists across page reloads (backed by `localStorage`); delete and clear-all both update the UI immediately.
- Analytics and Dashboard both fall back to clearly labeled demo data when there is no scan history yet, and switch to real computed statistics once scans exist.
- Feedback (helpful / not helpful + optional comment) saves to `localStorage` and is summarized on the About page.

## Known limitations of the test suite

The six cases above are the ones specified in the project brief and are the primary regression check for this prototype. They are not an exhaustive fuzz-test of every regex in `indicatorDictionary.ts` — a production version of this tool would add per-indicator unit tests and a larger labeled dataset of real (or synthetic) scam and non-scam messages.
