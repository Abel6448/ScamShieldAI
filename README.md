# ScamShield AI

### Intelligent Scam & Phishing Detection Assistant

A university Design Thinking (CIA III) prototype that analyzes suspicious messages, emails, job offers, payment requests, and website links, and produces an explainable scam-risk assessment — a score, the specific indicators behind it, a plain-language explanation, and a concrete recommendation.

The project now includes an optional Cloudflare Worker backend for Groq AI analysis, Supabase authentication and private scan history, and community reports. Live services require the user's own credentials; the app never claims an AI result when AI is not configured. See [docs/backend-setup.md](docs/backend-setup.md) for setup steps.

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

- **Analyzer** — paste content or upload a PNG/JPG/WEBP screenshot; local English OCR extracts editable text for the existing analysis pipeline, and standalone URLs show a consolidated reputation overview
- **History** — guest scans use browser `localStorage`; signed-in AI scans can be saved privately in Supabase; view or delete records
- **Analytics** — total scans, high-risk scans, average score, most common category, and two charts (by category, by risk level), based on real local or signed-in cloud history
- **Testing** — six predefined regression test cases with expected vs. actual risk level/category and pass/fail status
- **Design Thinking** — the full Empathy → Problem Definition → Ideation → Prototype → Testing → Refinement journey for this project, including which research is a plan vs. actually conducted
- **Feedback** — a "was this helpful?" prompt after every analysis, plus an optional comment, summarized on the About page
- **Local rule-based fallback** — works without an AI account; this fallback is labelled separately and runs in the browser
- **Optional AI backend** — Groq is called only from the Cloudflare Worker; submitted content is sent to the configured provider for AI analysis
- **Supabase integration** — optional account authentication, private cloud scan reports, and community reports
- **Screenshot privacy** — the selected image is processed in the browser and never uploaded or persisted; only the extracted text is analyzed, and AI analysis sends that text to configured providers

## AI technique used

A **weighted, saturating indicator-scoring engine**, not a single-keyword match:

1. `extractIndicators()` scans the input against a dictionary of regex-based rules across eight signal families (credential requests, financial/payment language, urgency, threats, rewards, job-scam patterns, impersonation, links, and secrecy pressure), each with its own severity and weight.
2. `calculateRiskScore()` sums the matched weights and passes them through a saturating curve (`100 × (1 − e^(−sum/55))`) plus a small bonus for signal diversity, so a single strong keyword can't max out the score, but several signals together reliably escalate the result — the way a real, multi-tactic scam message would.
3. `classifyRisk()` maps the score to LOW / MEDIUM / HIGH / CRITICAL.
4. `classifyCategory()` picks the most likely scam category from which indicators fired and which input tab was used.
5. `generateExplanation()`, `generateRecommendation()`, and `generateChecklist()` turn the matched indicators into human-readable reasoning and concrete next steps.
6. `analyzeURL()` runs a separate structural check on links (protocol, IP-based hosts, shorteners, subdomain count, suspicious TLDs, misleading domain keywords) and folds those points into the same scoring pipeline.

This deterministic engine is the supporting layer and local-only fallback; it requires no API key and is never presented as AI analysis. When configured, the Analyzer sends content to the Cloudflare Worker, which asks Groq for the primary structured assessment and uses the local indicators as supporting evidence.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Icons:** Lucide React
- **Charts:** Recharts
- **Routing:** React Router
- **Persistence:** Browser `localStorage` for guest scans; optional Supabase Auth/PostgreSQL for signed-in cloud history and community reports
- **Screenshot OCR:** Tesseract.js runs locally in the browser; it downloads the open-source English OCR engine/model from public CDNs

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
npm run worker:dev # run the local Cloudflare Worker API
npm run worker:typecheck
npm run verify:worker
npm run verify:screenshot
npm run lint      # lint the codebase
```

If using Supabase authentication, create `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Worker secrets belong in `.dev.vars` locally or Cloudflare Worker secrets in deployment. Never put private credentials in `VITE_` variables. See [docs/backend-setup.md](docs/backend-setup.md) for account setup and deployment.

## Project structure

```
src/
  components/     Layout, RiskGauge, RiskBadge, IndicatorCard, StatCard, ResultsPanel, Disclaimer
  pages/          Dashboard, Analyzer, History, Analytics, Testing, DesignThinking, About, Auth, Profile, CommunityReports
  services/       analysis engine, Worker API client, local screenshot OCR, URL analysis, storage, Supabase auth/cloud data
  data/           sampleExamples, testCases
  types/          shared application and database TypeScript types
worker/
  src/            Cloudflare Worker routes, Groq integration, URL reputation lookups
supabase/
  migrations/     PostgreSQL schema, RLS policies and report aggregation
scripts/
  verify.ts       standalone script that runs the test cases + edge cases outside the UI
  screenshot-verify.ts image type, size, and signature checks for uploads
  worker-verify.ts Worker API validation tests
docs/
  architecture.md
  ai-analysis.md
  testing.md
  design-thinking.md
```

## Testing

Run `npm run verify` for the six local engine cases, or open the **Testing** page in the app and click "Run all tests." `npm run verify:worker` checks Worker input validation, missing credentials, malformed/provider errors, valid AI-shaped responses, evidence validation, and mocked VirusTotal URL lookups. The tests mock provider replies; they do not claim live Groq, VirusTotal, URLhaus, or Supabase calls.

Edge cases handled: empty input, very long input, and malformed/unparseable URLs — none of these crash the engine or the UI.

## Limitations

- The local fallback is rule-based and deterministic; it can miss novel scam phrasing or flag unusual-but-legitimate messages. AI mode requires a configured Worker and Groq key; live AI was not tested without credentials.
- Screenshot OCR currently supports English only and requires a network connection to download the free Tesseract engine/model on first use. OCR can miss or misread text; users should review the extracted text. The image stays in the browser, but choosing AI analysis sends extracted text to the configured Worker/Groq. The extracted text follows existing scan-history behavior and may be saved in browser history for guests.
- Guest history and feedback use browser `localStorage`; signed-in scan records can be stored in Supabase without the original full message. Clearing browser storage removes guest records.
- Community reports are unverified user submissions, not proof of fraud. VirusTotal and URLhaus lookups require optional credentials. Google Safe Browsing is not enabled.
- The Design Thinking research (interviews/surveys) described in the app is a **research plan**, not data actually collected — this is clearly labeled in the app itself.

## Future enhancements

- Expand the indicator dictionary with more languages and region-specific scam patterns
- Add moderation and verification workflows for community reports
- Review and potentially add threat-intelligence providers after checking their current terms and quotas
- Add a browser extension or email-client plugin so content can be checked without copy-pasting
- Real user research to replace the current "prototype research assumption" content in Design Thinking
- Export scan history and analytics to PDF/CSV for CIA III report submission
