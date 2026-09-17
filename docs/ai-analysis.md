# AI Analysis Engine

## Why "weighted scoring", not keyword matching

A naive scanner that returns "scam" the moment it sees the word "urgent" would flag huge amounts of legitimate mail (a real bank alert, a genuine delivery notice) and would be trivially defeated by scams that avoid a single trigger word. Real scams are recognizable because they **stack multiple tactics at once** — urgency *and* a reward *and* a credential request *and* a link. The engine is built around that insight.

## Indicator families and weights

| Family | Example rule | Severity | Weight | Rationale |
|---|---|---|---|---|
| Credential harvesting | OTP / PIN / CVV / password request | HIGH | 30–32 | Irreversible, immediate harm if followed |
| Financial request | "send money", "UPI", "registration fee" | HIGH | 22 | Direct financial exposure |
| Bank/refund reference | "bank account", "refund", "account will be blocked" | MEDIUM | 12 | Often a pretext rather than the attack itself |
| Time pressure | "immediately", "within 10 minutes" | MEDIUM | 14 | Suppresses verification, but appears in some legitimate alerts too |
| Threat of consequence | "account will be suspended", "legal action" | HIGH | 20 | Fear-based coercion |
| Unrealistic reward | "congratulations", "you have won", "lottery" | MEDIUM | 18 | Classic lure, but "congratulations" alone appears in real messages |
| Job scam pattern | "work from home", "no interview", "guaranteed salary" | MEDIUM | 22 | Strong combined signal with a fee request |
| Impersonation | "bank", "police", "income tax", "courier" | MEDIUM | 10 | Weak alone — banks and couriers message people legitimately too |
| Suspicious link / click request | "click", raw URL, known shortener | HIGH | 18 | Standard phishing delivery mechanism |
| Secrecy pressure | "do not tell", "keep this confidential" | MEDIUM | 10 | Reduces the chance someone else catches the scam |

Weights were chosen so that **no single indicator can push a message to CRITICAL on its own** — see the scoring curve below — while two or three indicators from different families reliably do.

## Scoring formula

```
rawSum   = Σ(matched indicator weights) + urlExtraPoints
saturated = 100 × (1 − e^(−rawSum / 55))
diversityBonus = min(8, max(0, indicatorCount − 1) × 2)
score = round(min(100, saturated + diversityBonus))
```

The exponential-saturation curve means the score has diminishing returns as more weight piles up (so it converges toward, but rarely hits, 100), while the diversity bonus specifically rewards **breadth** of attack pattern over depth in one family — matching the real-world pattern that a scam combining five weak signals is often more dangerous than one message with a single strong one repeated.

## Classification thresholds

| Score | Level |
|---|---|
| 0–27 | LOW |
| 28–54 | MEDIUM |
| 55–79 | HIGH |
| 80–100 | CRITICAL |

## Category assignment

`classifyCategory()` uses the selected input tab plus which indicators fired, in priority order: URL tab → Malicious Link; Payment tab + financial/credential indicators → Payment/UPI Fraud; Job tab + job/financial indicators → Fake Job Offer; credential indicators → Phishing; reward indicators → Lottery/Reward Scam; remaining financial indicators → Payment/UPI Fraud; impersonation → Impersonation; link-only → Malicious Link; nothing matched → Uncategorized/Likely Legitimate.

## URL structural analysis

`analyzeURL()` is independent of the text-indicator engine and checks:

- **Protocol** — flags `http://` (unencrypted)
- **IP-based host** — a raw IP instead of a domain name
- **URL shortener** — known shortener domains that hide the real destination
- **Subdomain count** — 3+ subdomains, a common obfuscation technique
- **Suspicious TLD** — `.zip`, `.top`, `.xyz`, `.click`, etc.
- **Suspicious characters** — repeated hyphens, long digit runs, `%`/`@` in the host
- **Misleading domain keyword** — a trusted brand or security word (e.g. "paypal", "secure", "account") embedded in an otherwise unrelated domain

Each finding contributes points via `scoreUrlFinding()`, folded into the same saturating formula used for text. The tool never states a URL is "safe" — only that fewer or no structural red flags were found, and always recommends independent verification.

## Confidence indicator

`generateConfidence()` is a simple function of how many distinct indicator families fired: 0–1 → Low, 2–3 → Moderate, 4+ → High. This reflects how much corroborating evidence supports the verdict, not the accuracy of any single rule.

## Optional real AI integration

`src/services/aiProvider.ts` defines an `AIProvider` interface. `LocalAnalysisProvider` (the default, always active) simply calls the engine above with zero external dependencies. `OptionalLLMProvider` is a documented stub showing where a real LLM call would plug in — through a **server-side** route that reads an API key from environment variables, never from frontend code — to optionally enrich the explanation text. It currently falls back to the local engine so the app behaves identically with or without that integration configured.
