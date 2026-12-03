# Architecture

## Pipeline

```
USER INPUT
    ↓
Input Preprocessing        (trim, length clamp)
    ↓
Feature Extraction          extractIndicators()
    ↓
Scam Indicator Detection    indicatorDictionary.ts — regex rules by signal family
    ↓
Risk Scoring Engine         calculateRiskScore()  (weighted sum → saturating curve)
    ↓
AI Explanation Layer        generateExplanation()
    ↓
Risk Classification         classifyRisk(), classifyCategory()
    ↓
Recommended Action          generateRecommendation(), generateChecklist()
    ↓
USER RESULT                 AnalysisResult, rendered by ResultsPanel
```

For website URLs, a parallel path runs first:

```
URL INPUT → analyzeURL() → structural UrlFinding → scoreUrlFinding()
          → folded into the same calculateRiskScore() pipeline as extra points
```

## Module boundaries

| Module | Responsibility |
|---|---|
| `services/indicatorDictionary.ts` | Declarative list of indicator rules: id, title, severity, weight, explanation, regex patterns. Adding a new scam pattern means adding one entry here — no other file needs to change. |
| `services/analysisEngine.ts` | Pure functions: `extractIndicators`, `calculateRiskScore`, `classifyRisk`, `classifyCategory`, `generateExplanation`, `generateRecommendation`, `generateChecklist`, `generateConfidence`, and the two entry points `analyzeMessage` / `analyzeUrlInput`, unified by `runAnalysis`. |
| `services/urlAnalysis.ts` | `analyzeURL()` and `scoreUrlFinding()` — URL-specific structural checks, independent of the text-indicator engine. |
| `services/aiProvider.ts` | Explicitly local deterministic provider for the browser fallback. Hosted AI calls use `services/analysisApi.ts` and the Cloudflare Worker. |
| `services/analysisApi.ts` | Browser-to-Worker client; sends the selected content type and displays API errors so local analysis is never mistaken for AI. |
| `services/storage.ts` | All `localStorage` reads/writes for scan history and feedback. The only module allowed to touch `localStorage` directly. |
| `services/cloudData.ts`, `services/supabase.ts` | Supabase Auth client plus cloud report/history/feedback access. Private operations require the signed-in access token. |
| `data/sampleExamples.ts`, `data/testCases.ts` | Static demo content and the six regression test cases — kept out of the engine so the engine stays free of hardcoded examples. |
| `components/*` | Presentation only. `ResultsPanel` is the single place that renders a full `AnalysisResult`, reused by both the Analyzer page and the History page. |
| `pages/*` | Route-level composition: fetch/compute what a page needs, render the shared components. |

## Why the engine is separate from the UI

The brief calls for a "dedicated service/module for analysis rather than putting everything inside UI components." Concretely, no React component in this project touches a regex, a weight, or a scoring formula — every page imports `runAnalysis()` and renders whatever `AnalysisResult` comes back. The analyzer uses one input field, automatically routes standalone URLs to URL analysis, and treats other pasted content as a message; URL-bearing messages still receive reputation checks for extracted links. This means:

- The engine can be unit-tested with plain function calls (`scripts/verify.ts`) without rendering any UI.
- The scoring formula, weights, or indicator list can be tuned without touching a single component.
- Hosted AI is invoked from the Worker only; private credentials are not bundled into the browser.

## Data flow for a single scan

1. User types into the `Analyzer` page's textarea and picks a tab (`InputType`).
2. `handleAnalyze()` calls the Worker through `analysisApi.ts`. If the service is unavailable, the user may explicitly choose local-only `runAnalysis(text, inputType)`.
3. The Worker validates the request, runs local rules as supporting evidence, calls Groq, validates the response and exact evidence excerpts, and returns a structured `AnalysisResult`. The higher of the AI and supporting rule scores is used rather than averaging them.
4. The result is stored in local component state and rendered by `ResultsPanel`.
5. Guest scans are stored in browser `localStorage`. Signed-in scans are stored in Supabase with a short preview and without the original full content, provided the Worker database configuration is available.
