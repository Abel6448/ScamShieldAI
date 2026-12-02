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

## Automated Worker checks

Run `npm run verify:worker` to check health configuration, empty input, missing AI credentials, malformed provider JSON, provider failures, successful structured output, and rejection of evidence not present in the submitted text. `npm run worker:typecheck` type-checks Worker and shared analysis code.

No live Groq, Supabase, VirusTotal, or URLhaus request is claimed by these local tests. Configure credentials first and follow `docs/backend-setup.md` to test those integrations against their services.

## Known limitations of the test suite

The six cases above are the ones specified in the project brief and are the primary regression check for this prototype. They are not an exhaustive fuzz-test of every regex in `indicatorDictionary.ts` — a production version of this tool would add per-indicator unit tests and a larger labeled dataset of real (or synthetic) scam and non-scam messages.
