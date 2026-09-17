# ScamShield AI

### Intelligent Scam & Phishing Detection Assistant

A university Design Thinking (CIA III) prototype that analyzes suspicious messages, emails, job offers, payment requests, and website links, and produces an explainable scam-risk assessment — a score, the specific indicators behind it, a plain-language explanation, and a concrete recommendation.

---

## Problem statement

People frequently struggle to tell whether a message, job offer, payment request, email, or link is a scam. Attacks typically combine urgency, fake rewards, credential requests, and impersonation — patterns that are easy to miss in the moment, especially under time pressure. Generic "how to avoid scams" content doesn't help with the specific message someone just received.

## Solution

ScamShield AI lets a person paste in the exact content they're unsure about and get, within seconds:

- A **Risk Score** (0–100) and **Risk Level** (LOW / MEDIUM / HIGH / CRITICAL)
- The **scam category** (Phishing, Fake Job Offer, Payment/UPI Fraud, Impersonation, Malicious Link, Lottery/Reward Scam, or Likely Legitimate)
- Every **detected indicator**, with its severity and an explanation of why it matters
- A **plain-language AI explanation** of the overall verdict
- A specific **recommended action**
- A **safety checklist**
- For URLs, a dedicated structural breakdown (protocol, shorteners, IP-based hosts, subdomains, suspicious TLDs, misleading domains)

The tool never claims certainty — every result is framed as a risk assessment, not a guarantee, with a persistent disclaimer.

## Features

- **Analyzer** — five input types (Message, Email, Job Offer, Payment Request, Website URL), quick example content, character counting, and a full risk report per scan
- **History** — every scan is saved locally (`localStorage`); view, delete, or clear records
- **Analytics** — total scans, high-risk scans, average score, most common category, and two charts (by category, by risk level), with clearly labeled demo data when there's no history yet
- **Testing** — six predefined regression test cases with expected vs. actual risk level/category and pass/fail status
- **Design Thinking** — the full Empathy → Problem Definition → Ideation → Prototype → Testing → Refinement journey for this project, including which research is a plan vs. actually conducted
- **Feedback** — a "was this helpful?" prompt after every analysis, plus an optional comment, summarized on the About page
- **Fully local-first** — no backend, no account, nothing leaves the browser

## AI technique used

A **weighted, saturating indicator-scoring engine**, not a single-keyword match:

1. `extractIndicators()` scans the input against a dictionary of regex-based rules across eight signal families (credential requests, financial/payment language, urgency, threats, rewards, job-scam patterns, impersonation, links, and secrecy pressure), each with its own severity and weight.
2. `calculateRiskScore()` sums the matched weights and passes them through a saturating curve (`100 × (1 − e^(−sum/55))`) plus a small bonus for signal diversity, so a single strong keyword can't max out the score, but several signals together reliably escalate the result — the way a real, multi-tactic scam message would.
3. `classifyRisk()` maps the score to LOW / MEDIUM / HIGH / CRITICAL.
4. `classifyCategory()` picks the most likely scam category from which indicators fired and which input tab was used.
5. `generateExplanation()`, `generateRecommendation()`, and `generateChecklist()` turn the matched indicators into human-readable reasoning and concrete next steps.
6. `analyzeURL()` runs a separate structural check on links (protocol, IP-based hosts, shorteners, subdomain count, suspicious TLDs, misleading domain keywords) and folds those points into the same scoring pipeline.

This is fully deterministic and requires no API key. An `AIProvider` abstraction (`src/services/aiProvider.ts`) documents how an optional server-backed LLM could later refine the explanation text without changing the UI or breaking the app if no key is configured.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Icons:** Lucide React
- **Charts:** Recharts
- **Routing:** React Router
- **Persistence:** `localStorage` (no backend, no auth)

## Installation

```bash
npm install
```

## Running locally

```bash
npm run dev       # start the dev server
npm run build     # type-check and produce a production build in dist/
npm run preview   # serve the production build locally
npm run verify    # run the 6 engine test cases + edge cases from the terminal
npm run lint      # lint the codebase
```

## Project structure

```
src/
  components/     Layout, RiskGauge, RiskBadge, IndicatorCard, StatCard, ResultsPanel, Disclaimer
  pages/          Dashboard, Analyzer, HistoryPage, Analytics, Testing, DesignThinking, About
  services/       analysisEngine, indicatorDictionary, urlAnalysis, storage, aiProvider
  data/           sampleExamples, testCases
  types/          shared TypeScript types
scripts/
  verify.ts       standalone script that runs the test cases + edge cases outside the UI
docs/
  architecture.md
  ai-analysis.md
  testing.md
  design-thinking.md
```

## Testing

Run `npm run verify` for a terminal report, or open the **Testing** page in the app and click "Run all tests." Both exercise the same six cases: a lottery scam, a fake job offer, a UPI payment scam, a bank phishing/OTP message, a normal legitimate message, and a suspicious URL. All six currently pass.

Edge cases handled: empty input, very long input, and malformed/unparseable URLs — none of these crash the engine or the UI.

## Limitations

- The engine is rule-based and deterministic; it will miss novel scam phrasing that doesn't match any indicator pattern, and can occasionally flag unusual-but-legitimate messages (e.g. a genuine urgent bank alert).
- No real AI/LLM call is made by default — the "AI Explanation Layer" is generated from the matched indicators, not from a live language model.
- History and feedback are stored per-browser (`localStorage`); they aren't synced across devices and are lost if browser storage is cleared.
- The Design Thinking research (interviews/surveys) described in the app is a **research plan**, not data actually collected — this is clearly labeled in the app itself.

## Future enhancements

- Wire up the `OptionalLLMProvider` to a real backend endpoint for richer, model-generated explanations
- Expand the indicator dictionary with more languages and region-specific scam patterns
- Add a browser extension or email-client plugin so content can be checked without copy-pasting
- Real user research to replace the current "prototype research assumption" content in Design Thinking
- Export scan history and analytics to PDF/CSV for CIA III report submission
