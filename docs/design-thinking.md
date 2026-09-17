# Design Thinking Journey

This mirrors the in-app *Design Thinking* page and is provided here in a form suitable for pasting into a CIA III report.

## 1. Empathy

**Target users considered:** students, elderly users, job seekers, digital payment users, and general internet users — groups disproportionately targeted by phishing, fake job, and payment scams in digital-payment-heavy markets like India.

**Research methods (plan):** informal interviews, direct observation of how people react to suspicious messages, a short survey/questionnaire, and analysis of publicly known, common scam patterns.

> **Prototype research assumption:** no formal interviews or surveys have actually been conducted for this prototype. The user groups and pain points above are a research *plan*, presented honestly as such — not reported findings. This is stated explicitly in the app itself to avoid overstating the evidence behind the design.

## 2. Problem definition

> "Digital users need a simple way to understand whether suspicious messages, offers, payment requests, and links are potentially fraudulent, because scam indicators are often difficult to recognize."

## 3. Ideation

Five directions were considered:

1. **Scam awareness website** — static content only; doesn't help with a specific message someone just received.
2. **Browser extension** — useful long-term, but needs browser-store distribution and is harder to demo as a standalone prototype.
3. **Chatbot** — conversational, but less suited to a structured, explainable risk breakdown at a glance.
4. **Scam reporting platform** — valuable for collective defense, but reactive; doesn't help in the moment someone is deciding whether to act.
5. **AI Scam Analyzer (selected)** — gives an immediate, explainable risk assessment for the exact content a person is worried about, in the moment they need it.

## 4. Prototype

ScamShield AI implements idea 5 directly: paste the suspicious content, choose its type, and receive a risk score, the specific indicators driving it, a plain-language explanation, and a concrete recommendation — see `docs/architecture.md` and `docs/ai-analysis.md` for the technical implementation.

## 5. Testing

The *Testing* page (and `npm run verify`) runs six predefined cases — a lottery scam, fake job offer, UPI payment scam, bank phishing/OTP message, a normal legitimate message, and a suspicious URL — each checked against an expected risk level and category. See `docs/testing.md` for full results.

## 6. Refinement / iteration

| Version | Change |
|---|---|
| V1 | Basic keyword-based detection |
| V2 | Weighted risk scoring (saturating curve instead of raw keyword counts) |
| V3 | Multiple scam categories (phishing, job scams, payment fraud, impersonation, reward scams) |
| V4 | URL structural analysis (protocol, shorteners, IP hosts, suspicious TLDs, misleading domains) |
| V5 | Explanation + recommendation generation per result |
| V6 | Feedback module, to let future iterations be prioritized by what real users find unhelpful |

> These are prototype development iterations planned and built during this project, not changes driven by real end-user feedback yet. The in-app Feedback module (Analyzer results → "Was this analysis helpful?", summarized on the About page) exists specifically to start collecting that feedback going forward.
