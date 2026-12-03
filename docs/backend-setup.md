# Backend and service setup

ScamShield keeps its AI provider credentials on a Cloudflare Worker. The browser never receives the Groq or Supabase service-role key. Local rule-based analysis remains available as an explicitly labelled option when the Worker or AI provider is unavailable.

## Run locally

1. If using Supabase authentication, create `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. In a separate terminal, run `npm run worker:dev`.
3. Run `npm run dev` in the project terminal and open the URL Vite prints.
4. The Analyzer sends content to the Worker and then Groq. Use the local fallback button if you do not want to send content to the AI service.

For local Worker settings, create the ignored `.dev.vars` file in the project root:

```text
GROQ_API_KEY=your-key-from-groq
GROQ_MODEL=openai/gpt-oss-20b
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=your-project-publishable-key
URLHAUS_AUTH_KEY=your-urlhaus-key
VIRUSTOTAL_API_KEY=your-virustotal-public-api-key
ALLOWED_ORIGIN=http://localhost:5173
```

Do not commit `.dev.vars`. Do not prefix Worker secrets with `VITE_`.

## Groq setup

1. Create a Groq account at [console.groq.com](https://console.groq.com/).
2. Select the **Free** plan; do not upgrade to the Developer or Enterprise plans or enable paid billing.
3. Create an API key in the account's API-key settings. Keep it private.
4. Confirm that `openai/gpt-oss-20b` is available on the Free plan and review its current [model limits](https://console.groq.com/docs/rate-limits).
5. Set `GROQ_API_KEY` as a local Worker secret or Cloudflare Worker secret. Keep `GROQ_MODEL` configurable if you choose a different model available without charge; the project does not automatically switch models.
6. Restart the Worker and check `GET /api/health`. It reports whether configuration exists but never returns secret values.

This project does not claim live AI is working until a valid API key has been configured and a real request succeeds. Provider errors are shown to the user; they are not silently replaced with a rule-based result.

## VirusTotal URL reputation

VirusTotal's Public API is free for non-commercial or academic use and is limited to 4 interactions per minute. It requires a free VirusTotal Community account and a public API key. See the current [Public vs. Private API terms and limits](https://virustotal.readme.io/docs/difference-public-private.md) and [API key instructions](https://virustotal.readme.io/docs/please-give-me-an-api-key.md). The Public API must not be used for commercial or government workloads.

Set `VIRUSTOTAL_API_KEY` in the ignored local `.dev.vars` file or as a Cloudflare Worker secret. Never put it in `.env`, a `VITE_` variable, or frontend code. The Worker reports only whether the key is configured; it never returns the key.

When configured, the Worker extracts up to two distinct public HTTP(S) URLs from the submitted message, email, job offer, or URL input and requests their VirusTotal reports. If a URL has no report yet, the Worker submits it for scanning; a new scan may still be pending, in which case re-analyze later to retrieve its report. The two-URL cap keeps a worst-case request within the free API's 4-interaction-per-minute limit. The UI displays engine verdict counts, not a computed safe score. A missing report, an undetected URL, or zero malicious detections is not proof of safety. VirusTotal's [API documentation](https://docs.virustotal.com/reference/scan-url) warns that URLs queried or submitted through the API are added to its dataset and made accessible to the community. Do not analyze private, confidential, or personally identifying URLs. The Worker handles rate-limit responses without failing the overall scam analysis. When signed-in users save cloud history, full URL paths and query strings are removed from stored URL reputation and previews.

## Screenshot OCR and privacy

The Analyzer accepts PNG, JPG, and WEBP images up to 10 MB. It validates the declared format, file signature, decodability, and image dimensions before previewing. Tesseract.js performs English OCR in the user's browser; the screenshot itself is not sent to the Worker, Groq, Supabase, VirusTotal, or URLhaus, and the application does not persist the image. The free Tesseract worker, WebAssembly core, and English language model are downloaded from public CDNs, so first use requires a network connection. No OCR API key or paid service is required.

Users can review and edit extracted text before analysis. If they choose AI analysis, only that text is sent to the configured Cloudflare Worker and Groq; URL reputation services may separately receive extracted public URLs when configured. Choosing local rule-based analysis keeps the text in the browser. The extracted text follows the existing scan-history behavior (guest preview/history in browser storage, signed-in result in private cloud history subject to its privacy redactions). OCR may miss or misread text; users should verify the extraction before relying on a result.

## Supabase setup

1. The existing Supabase project already has its schema migration applied. Do not run it again. For a separate, newly created project only, open the SQL Editor and run [`supabase/migrations/202612010001_initial_schema.sql`](../supabase/migrations/202612010001_initial_schema.sql).
2. Apply [`supabase/migrations/202612040001_community_report_votes.sql`](../supabase/migrations/202612040001_community_report_votes.sql) once to the existing project to enable authenticated, one-report-per-account community counts.
3. Copy the project URL and publishable key to `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Legacy anon keys are also accepted.
4. Configure `SUPABASE_URL` and the public `SUPABASE_PUBLISHABLE_KEY` for the Worker. The Worker combines that public key with each verified user's access token so Supabase RLS policies are applied to history and reports. The service-role key is not needed by this integration.
5. Keep Supabase Auth email confirmation enabled and configure its redirect URL settings for the local Vite origin (`http://localhost:5173`) and the deployed site. The signup UI uses a generic response for duplicate addresses; email confirmation also prevents a session from being issued only for newly registered addresses.

The existing migration creates profiles from Supabase Auth users, private scan history, community reports, feedback, indexes, and Row Level Security policies. It has already been applied for this project; do not run it again as part of this setup. Cloud scan records keep a short preview and the structured result, not the original full message. Users can delete history from the History page. Community reports are public, but reporter identifiers are not selectable by public clients. Report submission requires a signed-in user and uses an authenticated database function; each account can contribute only once to a given indicator's count.

## Netlify frontend deployment

The repository includes `netlify.toml` for the Vite build (`npm run build`, published from `dist`) and React Router fallback. Connect the GitHub repository to Netlify and deploy the `main` branch.

The frontend needs these Netlify environment variables for the hosted services. Configure them in Netlify for the production deploy context and trigger a new deploy after changing them:

- `VITE_API_BASE_URL`: the deployed Cloudflare Worker origin, with no trailing slash.
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`: the existing Supabase project URL and publishable key, if using Supabase features.

The local `.env` file is ignored by Git and is not sent to Netlify. It may set `VITE_API_BASE_URL=http://localhost:8787` for local development; do not copy this value into Netlify. If `VITE_API_BASE_URL` is missing from a production build, AI analysis will report a configuration error rather than sending requests to Netlify's own `/api/...` path.

Deploy the frontend once to obtain its `netlify.app` origin, set that exact origin in Cloudflare as `ALLOWED_ORIGINS`, and deploy the Worker. Multiple exact origins can be comma-separated for preview deployments; do not use `*`. Set the deployed Worker origin as `VITE_API_BASE_URL` in Netlify and trigger a new frontend deployment. Set Groq, VirusTotal, and any other private provider keys only as Cloudflare Worker secrets; never put them in Netlify frontend variables or `VITE_` variables. Update Supabase Auth redirect URLs to include the deployed frontend origin.

## Cloudflare Worker setup

1. Install dependencies with `npm install`.
2. Sign in with `npx wrangler login`.
3. Set `GROQ_API_KEY` and, optionally, `URLHAUS_AUTH_KEY` with `npx wrangler secret put`. Configure `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as Worker variables. The Supabase URL and publishable key are not service-role secrets. The app does not use a service-role key for normal database operations; if you previously configured one, it can be removed from Worker secrets.
4. Configure the Cloudflare Worker variable `ALLOWED_ORIGINS` to the exact deployed frontend origin(s). Local development defaults to `http://localhost:5173`; production must not rely on that default.
5. Run `npm run worker:typecheck`, then `npm run worker:dev` for local testing.
6. Deploy with `npm run worker:deploy`. Set the deployed Worker URL as `VITE_API_BASE_URL` in the frontend build environment.

### Production deployment checklist

- Netlify production environment: `VITE_API_BASE_URL=https://<your-worker>.<your-account>.workers.dev` (no trailing slash).
- Netlify, if using Supabase: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Cloudflare Worker variable: `ALLOWED_ORIGINS=http://localhost:5173,https://scamshieldai-591m.netlify.app` (replace the production origin if your Netlify site URL changes; add only exact preview origins if needed).
- Cloudflare Worker secret: `GROQ_API_KEY` (required for AI analysis).
- Optional Cloudflare Worker secrets: `VIRUSTOTAL_API_KEY`, `URLHAUS_AUTH_KEY`.
- Optional Cloudflare Worker variables for Supabase history: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`. Never configure a Supabase service-role key.
- After setting/changing values: deploy the Worker and rebuild/redeploy the Netlify frontend. Verify `GET https://<your-worker>.<your-account>.workers.dev/api/health` reports `status: "ok"` and `aiConfigured: true`; then submit a real test scan from the deployed site.

The Worker uses a Cloudflare rate-limit binding in deployment and a per-isolate in-memory limiter as a local fallback. Cloudflare documents this binding as approximate per location, so it is a basic abuse limit, not a strict global quota. The worker limits content size and length, caps model output tokens, validates model JSON, verifies Supabase sessions server-side, and does not fetch submitted URLs.

## Threat intelligence and privacy

URLhaus lookups are optional and require a free abuse.ch `Auth-Key`; when enabled, the submitted URL is sent to URLhaus. Its community API is free under fair-use terms for authenticated, not-for-profit users; commercial or for-profit use may require a paid subscription. A URL absent from that feed is reported as “no known threat”, never “safe”. Google Safe Browsing is not activated because its terms restrict commercial use and it may share submitted URLs.

The AI service receives the submitted content when AI analysis is selected. VirusTotal receives extracted public URLs when its key is configured; VirusTotal may add queried URLs to its community dataset. Do not paste passwords, OTPs, private URLs, or unrelated sensitive information. The local rule-based fallback runs in the browser. The URL analyzer parses URLs but does not open or execute them.

Free-tier quotas and eligibility can change. Check each provider's current terms and usage limits; this project does not enable a paid fallback or automatic model upgrade.

## Implemented and not yet available

- Implemented: Worker health, AI analysis, structural URL analysis, optional VirusTotal and URLhaus lookups, Supabase Auth UI, private cloud scan storage/retrieval/deletion, and community report browsing/submission.
- Requires account configuration: live Groq, VirusTotal and URLhaus lookups, Supabase Auth/database, and Cloudflare deployment.
- Not activated: Google Safe Browsing, automated report moderation, and production email delivery settings.
