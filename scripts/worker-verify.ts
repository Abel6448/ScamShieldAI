import worker from "../worker/src/index";

type TestEnv = {
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  ALLOWED_ORIGINS?: string;
  ALLOWED_ORIGIN?: string;
  URLHAUS_AUTH_KEY?: string;
  VIRUSTOTAL_API_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
};

let requestId = 0;

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertStrictJsonSchemaRequest(init?: RequestInit): void {
  const body = JSON.parse(String(init?.body)) as {
    response_format?: {
      type?: string;
      json_schema?: {
        strict?: boolean;
        schema?: { required?: string[]; additionalProperties?: boolean };
      };
    };
  };
  const format = body.response_format;
  assert(
    format?.type === "json_schema"
      && format.json_schema?.strict === true
      && format.json_schema.schema?.additionalProperties === false
      && format.json_schema.schema.required?.includes("evidence"),
    "Groq requests must require strict JSON Schema output for the full report",
  );
}

function makeRequest(path: string, method = "GET", body?: unknown, origin?: string): Request {
  return new Request(`https://worker.test${path}`, {
    method,
    headers: {
      "CF-Connecting-IP": `test-${++requestId}`,
      ...(origin ? { Origin: origin } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function main() {
  const env: TestEnv = {};
  env.ALLOWED_ORIGINS = "https://scamshieldai-591m.netlify.app, https://preview.scamshield.test";
  const allowedPreflight = await worker.fetch(
    makeRequest("/api/analyze", "OPTIONS", undefined, "https://scamshieldai-591m.netlify.app"),
    env,
  );
  assert(
    allowedPreflight.status === 204
      && allowedPreflight.headers.get("Access-Control-Allow-Origin") === "https://scamshieldai-591m.netlify.app",
    "preflight must allow an exact origin from the configured origin list",
  );
  const blockedPreflight = await worker.fetch(makeRequest("/api/analyze", "OPTIONS", undefined, "https://other.test"), env);
  assert(
    blockedPreflight.status === 204 && !blockedPreflight.headers.has("Access-Control-Allow-Origin"),
    "preflight must not grant CORS access to an unconfigured origin",
  );
  env.ALLOWED_ORIGINS = undefined;
  const localPreflight = await worker.fetch(makeRequest("/api/analyze", "OPTIONS", undefined, "http://localhost:5173"), env);
  assert(
    localPreflight.headers.get("Access-Control-Allow-Origin") === "http://localhost:5173",
    "local Worker development must continue allowing the Vite origin by default",
  );
  const health = await worker.fetch(makeRequest("/api/health"), env);
  const healthBody = await health.json() as { status: string; aiConfigured: boolean; virusTotalConfigured: boolean };
  assert(
    healthBody.status === "ok" && !healthBody.aiConfigured && !healthBody.virusTotalConfigured,
    "health must not reveal secrets and must report missing provider setup",
  );

  const invalid = await worker.fetch(makeRequest("/api/analyze", "POST", { content: "", inputType: "message" }), env);
  assert(invalid.status === 400, "empty input must be rejected");

  const noKey = await worker.fetch(makeRequest("/api/analyze", "POST", { content: "hello", inputType: "message" }), env);
  const noKeyBody = await noKey.json() as { code: string };
  assert(noKey.status === 503 && noKeyBody.code === "AI_NOT_CONFIGURED", "missing credentials must return an explicit setup error");

  const noDatabase = await worker.fetch(makeRequest("/api/reports"), env);
  assert(noDatabase.status === 503, "community reports must report missing database configuration");
  env.SUPABASE_URL = "https://supabase.test";
  env.SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";
  const noSession = await worker.fetch(makeRequest("/api/history"), env);
  assert(noSession.status === 401, "cloud history must require a verified user session");

  const originalFetch = globalThis.fetch;
  try {
    env.GROQ_API_KEY = "test-only-not-a-real-key";
    env.SUPABASE_URL = undefined;
    env.SUPABASE_PUBLISHABLE_KEY = undefined;
    let malformedAttempts = 0;
    globalThis.fetch = async (_input, init) => {
      assertStrictJsonSchemaRequest(init);
      malformedAttempts += 1;
      return new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", message: { content: "{ malformed json" } }],
      }), { status: 200 });
    };
    const malformed = await worker.fetch(makeRequest("/api/analyze", "POST", { content: "hello", inputType: "message" }), env);
    const malformedBody = await malformed.json() as { code: string; error: string };
    assert(
      malformed.status === 502 && malformedBody.code === "AI_INVALID_RESPONSE"
        && malformedAttempts === 2 && malformedBody.error.includes("after one retry"),
      "malformed model JSON must be rejected after exactly one retry with a clear error",
    );

    let providerAttempts = 0;
    globalThis.fetch = async () => {
      providerAttempts += 1;
      return new Response("provider unavailable", { status: 429 });
    };
    const unavailable = await worker.fetch(makeRequest("/api/analyze", "POST", { content: "hello", inputType: "message" }), env);
    const unavailableBody = await unavailable.json() as { code: string };
    assert(
      unavailable.status === 502 && unavailableBody.code === "AI_PROVIDER_ERROR" && providerAttempts === 1,
      "provider failures must be reported safely without retrying non-format errors",
    );

    const content = "Send your OTP immediately.";
    const analysis = {
      riskScore: 70,
      riskLevel: "HIGH",
      classification: "SCAM",
      scamCategory: "Phishing",
      summary: "Requests a verification code under time pressure.",
      detailedExplanation: "It requests an OTP and creates urgency.",
      detectedIndicators: ["OTP request", "Urgency"],
      evidence: ["Send your OTP", "immediately"],
      manipulationTechniques: ["Urgency"],
      recommendedActions: ["Do not share the OTP."],
      confidence: "HIGH",
      limitations: ["The sender identity cannot be verified."],
    };
    let retryAttempts = 0;
    globalThis.fetch = async (_input, init) => {
      assertStrictJsonSchemaRequest(init);
      retryAttempts += 1;
      return new Response(JSON.stringify({
        choices: [{
          finish_reason: retryAttempts === 1 ? "length" : "stop",
          message: { content: JSON.stringify(analysis) },
        }],
      }), { status: 200 });
    };
    const valid = await worker.fetch(makeRequest("/api/analyze", "POST", { content, inputType: "message" }), env);
    const validBody = await valid.json() as { analysisMode: string; evidence: string[]; riskScore: number };
    assert(
      valid.status === 200 && validBody.analysisMode === "ai" && retryAttempts === 2,
      "truncated model output must be retried once before accepting a complete report",
    );
    assert(validBody.evidence.includes("Send your OTP"), "the validated report must retain input evidence");
    assert(validBody.riskScore >= 70, "supporting rules must not lower the AI risk score");

    const reportWithoutConfidence = Object.fromEntries(
      Object.entries(analysis).filter(([field]) => field !== "confidence"),
    );
    let missingFieldAttempts = 0;
    globalThis.fetch = async (_input, init) => {
      assertStrictJsonSchemaRequest(init);
      missingFieldAttempts += 1;
      return new Response(JSON.stringify({
        choices: [{
          finish_reason: "stop",
          message: {
            content: JSON.stringify(missingFieldAttempts === 1 ? reportWithoutConfidence : analysis),
          },
        }],
      }), { status: 200 });
    };
    const missingFieldResponse = await worker.fetch(
      makeRequest("/api/analyze", "POST", { content, inputType: "message" }),
      env,
    );
    assert(
      missingFieldResponse.status === 200 && missingFieldAttempts === 2,
      "reports missing a required field must be retried and accepted only after full validation",
    );

    let extraFieldAttempts = 0;
    globalThis.fetch = async (_input, init) => {
      assertStrictJsonSchemaRequest(init);
      extraFieldAttempts += 1;
      return new Response(JSON.stringify({
        choices: [{
          finish_reason: "stop",
          message: { content: JSON.stringify({ ...analysis, unexpectedField: "not allowed" }) },
        }],
      }), { status: 200 });
    };
    const extraFieldResponse = await worker.fetch(
      makeRequest("/api/analyze", "POST", { content, inputType: "message" }),
      env,
    );
    const extraFieldBody = await extraFieldResponse.json() as { code: string };
    assert(
      extraFieldResponse.status === 502 && extraFieldBody.code === "AI_INVALID_RESPONSE" && extraFieldAttempts === 2,
      "unexpected report fields must remain invalid after exactly one retry",
    );

    const noVirusTotalKeyContent = "Review https://open-checking.site/link.";
    env.VIRUSTOTAL_API_KEY = undefined;
    globalThis.fetch = async (input) => {
      assert(String(input) === "https://api.groq.com/openai/v1/chat/completions", "missing VirusTotal configuration must not send links to an external API");
      return new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ ...analysis, evidence: ["https://open-checking.site/link"] }) } }],
      }), { status: 200 });
    };
    const noVirusTotalKeyResponse = await worker.fetch(
      makeRequest("/api/analyze", "POST", { content: noVirusTotalKeyContent, inputType: "message" }),
      env,
    );
    const noVirusTotalKeyBody = await noVirusTotalKeyResponse.json() as {
      urlReputation: Array<{ status: string }>;
    };
    assert(
      noVirusTotalKeyResponse.status === 200 && noVirusTotalKeyBody.urlReputation[0].status === "not_configured",
      "AI analysis must continue when VirusTotal is not configured and disclose the missing lookup",
    );

    const linkedContent = [
      "Please review https://phish-check.site/login and www.account-verify.net/confirm.",
      "Also check https://billing-warning.org/pay.",
      "The first URL appears again: https://phish-check.site/login. Contact help@example.org.",
      "Do not query this private address: http://127.0.0.1/admin.",
    ].join(" ");
    const linkedAnalysis = {
      ...analysis,
      evidence: ["https://phish-check.site/login"],
    };
    env.VIRUSTOTAL_API_KEY = "test-only-virus-total-key";
    let virusTotalCalls = 0;
    let sawVirusTotalKey = false;
    globalThis.fetch = async (input, init) => {
      if (String(input) === "https://api.groq.com/openai/v1/chat/completions") {
        return new Response(JSON.stringify({
          choices: [{ finish_reason: "stop", message: { content: JSON.stringify(linkedAnalysis) } }],
        }), { status: 200 });
      }

      assert(String(input).startsWith("https://www.virustotal.com/api/v3/urls/"), "extracted links must be queried through VirusTotal only");
      sawVirusTotalKey = sawVirusTotalKey || new Headers(init?.headers).get("x-apikey") === "test-only-virus-total-key";
      virusTotalCalls += 1;
      if (virusTotalCalls === 1) {
        return new Response(JSON.stringify({
          data: {
            id: "test-url-id",
            attributes: {
              last_analysis_stats: { harmless: 15, malicious: 2, suspicious: 1, undetected: 20, timeout: 0 },
            },
          },
        }), { status: 200 });
      }
      return new Response("rate limit", { status: 429 });
    };
    const linkedResponse = await worker.fetch(
      makeRequest("/api/analyze", "POST", { content: linkedContent, inputType: "email" }),
      env,
    );
    const linkedBody = await linkedResponse.json() as {
      urlReputation: Array<{ status: string; stats?: { malicious: number } }>;
      urlReputationSkipped: number;
    };
    assert(linkedResponse.status === 200, "a VirusTotal rate limit must not fail the whole analysis");
    assert(virusTotalCalls === 2 && sawVirusTotalKey, "unique public URLs must be queried server-side using the Worker key");
    assert(linkedBody.urlReputation.length === 2 && linkedBody.urlReputationSkipped === 1, "URL extraction must deduplicate links and cap checks at two");
    assert(linkedBody.urlReputation[0].status === "reported" && linkedBody.urlReputation[0].stats?.malicious === 2, "VirusTotal engine counts must be returned");
    assert(linkedBody.urlReputation[1].status === "rate_limited", "VirusTotal rate limits must be represented explicitly");
    assert(!linkedBody.urlReputation.some((result) => result.url.includes("127.0.0.1")), "private URLs must not be sent to VirusTotal");

    const newUrlContent = "Review https://new-campaign.scan-demo.net/click.";
    const newUrlAnalysis = { ...analysis, evidence: ["https://new-campaign.scan-demo.net/click"] };
    let scanSubmissionCalls = 0;
    globalThis.fetch = async (input, init) => {
      if (String(input) === "https://api.groq.com/openai/v1/chat/completions") {
        return new Response(JSON.stringify({
          choices: [{ finish_reason: "stop", message: { content: JSON.stringify(newUrlAnalysis) } }],
        }), { status: 200 });
      }
      if (String(input).startsWith("https://www.virustotal.com/api/v3/urls/")) {
        scanSubmissionCalls += 1;
        return new Response("not found", { status: 404 });
      }
      assert(String(input) === "https://www.virustotal.com/api/v3/urls", "new URLs must be submitted to VirusTotal's scan endpoint");
      assert(new Headers(init?.headers).get("x-apikey") === "test-only-virus-total-key", "URL submission must use the server-side API key");
      const submittedUrl = new URLSearchParams(String(init?.body)).get("url");
      assert(submittedUrl === "https://new-campaign.scan-demo.net/click", "only the extracted URL should be submitted");
      scanSubmissionCalls += 1;
      return new Response(JSON.stringify({
        data: { id: "analysis-id", attributes: { status: "queued", stats: {} } },
      }), { status: 200 });
    };
    const pendingScanResponse = await worker.fetch(
      makeRequest("/api/analyze", "POST", { content: newUrlContent, inputType: "job" }),
      env,
    );
    const pendingScanBody = await pendingScanResponse.json() as {
      urlReputation: Array<{ status: string }>;
    };
    assert(
      pendingScanResponse.status === 200 && scanSubmissionCalls === 2
        && pendingScanBody.urlReputation[0].status === "scan_pending",
      "new VirusTotal scans must report pending state without failing the analysis",
    );

    analysis.evidence = ["this phrase is not in the submitted text"];
    let evidenceAttempts = 0;
    globalThis.fetch = async (_input, init) => {
      assertStrictJsonSchemaRequest(init);
      evidenceAttempts += 1;
      return new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", message: { content: JSON.stringify(analysis) } }],
      }), { status: 200 });
    };
    const inventedEvidence = await worker.fetch(makeRequest("/api/analyze", "POST", { content, inputType: "message" }), env);
    const inventedEvidenceBody = await inventedEvidence.json() as { code: string };
    assert(
      inventedEvidence.status === 502 && inventedEvidenceBody.code === "AI_INVALID_RESPONSE" && evidenceAttempts === 2,
      "evidence not present in the input must remain rejected after exactly one retry",
    );

    env.SUPABASE_URL = "https://supabase.test";
    env.SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";
    const invalidReportRequest = new Request("https://worker.test/api/reports", {
      method: "POST",
      headers: {
        "CF-Connecting-IP": `test-${++requestId}`,
        "Content-Type": "application/json",
        "Authorization": "Bearer user-access-token",
      },
      body: JSON.stringify({
        reportType: "message",
        indicator: "ab",
        category: "Phishing",
        description: "too short",
      }),
    });
    globalThis.fetch = async (input) => {
      assert(String(input).endsWith("/auth/v1/user"), "report input must be checked after token verification");
      return new Response(JSON.stringify({ id: "user-123" }), { status: 200 });
    };
    const invalidReport = await worker.fetch(invalidReportRequest, env);
    assert(invalidReport.status === 400, "community report input must be validated for authenticated users");

    let sawReportRpc = false;
    globalThis.fetch = async (input, init) => {
      if (String(input).endsWith("/auth/v1/user")) {
        return new Response(JSON.stringify({ id: "user-123" }), { status: 200 });
      }
      assert(
        String(input) === "https://supabase.test/rest/v1/rpc/record_community_report",
        "community report submissions must use the authenticated aggregation RPC",
      );
      const requestHeaders = new Headers(init?.headers);
      const rpcBody = JSON.parse(String(init?.body)) as {
        p_report_type: string;
        p_indicator: string;
        p_category: string;
        p_description: string;
      };
      sawReportRpc = requestHeaders.get("Authorization") === "Bearer user-access-token"
        && requestHeaders.get("apikey") === "test-publishable-key"
        && rpcBody.p_report_type === "url"
        && rpcBody.p_indicator === "suspicious.example";
      return new Response(JSON.stringify([{
        report_id: "report-123",
        report_count: 2,
        already_reported: false,
      }]), { status: 200 });
    };
    const reportRequest = new Request("https://worker.test/api/reports", {
      method: "POST",
      headers: {
        "CF-Connecting-IP": `test-${++requestId}`,
        "Content-Type": "application/json",
        "Authorization": "Bearer user-access-token",
      },
      body: JSON.stringify({
        reportType: "url",
        indicator: "https://suspicious.example/private/path?token=example",
        category: "Malicious Link",
        description: "The site impersonates my bank and requests login credentials.",
      }),
    });
    const reportResponse = await worker.fetch(reportRequest, env);
    const reportBody = await reportResponse.json() as { submitted: boolean; reportCount: number };
    assert(
      reportResponse.status === 201 && reportBody.submitted && reportBody.reportCount === 2 && sawReportRpc,
      "authenticated community reports must return the aggregated count",
    );

    let sawUserToken = false;
    globalThis.fetch = async (input, init) => {
      if (String(input).endsWith("/auth/v1/user")) {
        return new Response(JSON.stringify({ id: "user-123" }), { status: 200 });
      }
      const headers = new Headers(init?.headers);
      sawUserToken = headers.get("Authorization") === "Bearer user-access-token"
        && headers.get("apikey") === "test-publishable-key";
      return new Response("[]", { status: 200 });
    };
    const historyRequest = new Request("https://worker.test/api/history", {
      headers: {
        "CF-Connecting-IP": `test-${++requestId}`,
        "Authorization": "Bearer user-access-token",
      },
    });
    const historyResponse = await worker.fetch(historyRequest, env);
    assert(historyResponse.status === 200 && sawUserToken, "history reads must use the user's token so Supabase RLS applies");
  } finally {
    globalThis.fetch = originalFetch;
  }

  console.log("Worker checks passed: health, validation, Groq errors and reports, URL extraction, VirusTotal authentication/rate limits, evidence validation, RLS-scoped history.");
}

void main();
