import worker from "../worker/src/index";

type TestEnv = {
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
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

function makeRequest(path: string, method = "GET", body?: unknown): Request {
  return new Request(`https://worker.test${path}`, {
    method,
    headers: {
      "CF-Connecting-IP": `test-${++requestId}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function main() {
  const env: TestEnv = {};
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
    globalThis.fetch = async () => new Response(JSON.stringify({
      choices: [{ message: { content: "{ malformed json" } }],
    }), { status: 200 });
    const malformed = await worker.fetch(makeRequest("/api/analyze", "POST", { content: "hello", inputType: "message" }), env);
    const malformedBody = await malformed.json() as { code: string };
    assert(malformed.status === 502 && malformedBody.code === "AI_INVALID_RESPONSE", "malformed model JSON must be rejected");

    globalThis.fetch = async () => new Response("provider unavailable", { status: 429 });
    const unavailable = await worker.fetch(makeRequest("/api/analyze", "POST", { content: "hello", inputType: "message" }), env);
    const unavailableBody = await unavailable.json() as { code: string };
    assert(unavailable.status === 502 && unavailableBody.code === "AI_PROVIDER_ERROR", "provider failures must be reported safely");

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
    globalThis.fetch = async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(analysis) } }],
    }), { status: 200 });
    const valid = await worker.fetch(makeRequest("/api/analyze", "POST", { content, inputType: "message" }), env);
    const validBody = await valid.json() as { analysisMode: string; evidence: string[]; riskScore: number };
    assert(valid.status === 200 && validBody.analysisMode === "ai", "valid model output must be labelled AI");
    assert(validBody.evidence.includes("Send your OTP"), "the validated report must retain input evidence");
    assert(validBody.riskScore >= 70, "supporting rules must not lower the AI risk score");

    const noVirusTotalKeyContent = "Review https://open-checking.site/link.";
    env.VIRUSTOTAL_API_KEY = undefined;
    globalThis.fetch = async (input) => {
      assert(String(input) === "https://api.groq.com/openai/v1/chat/completions", "missing VirusTotal configuration must not send links to an external API");
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ ...analysis, evidence: ["https://open-checking.site/link"] }) } }],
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
          choices: [{ message: { content: JSON.stringify(linkedAnalysis) } }],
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
          choices: [{ message: { content: JSON.stringify(newUrlAnalysis) } }],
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
    globalThis.fetch = async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(analysis) } }],
    }), { status: 200 });
    const inventedEvidence = await worker.fetch(makeRequest("/api/analyze", "POST", { content, inputType: "message" }), env);
    assert(inventedEvidence.status === 502, "evidence not present in the input must be rejected");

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
