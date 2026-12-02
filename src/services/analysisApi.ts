import type { AnalysisResult, InputType, UrlReputation } from "../types";
import { getAccessToken } from "./supabase";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

export class AnalysisApiError extends Error {
  readonly code?: string;

  constructor(
    message: string,
    code?: string,
  ) {
    super(message);
    this.name = "AnalysisApiError";
    this.code = code;
  }
}

export async function analyzeWithAi(content: string, inputType: InputType): Promise<AnalysisResult> {
  const endpoint = inputType === "url" ? "/api/analyze-url" : "/api/analyze";
  let response: Response;
  try {
    const token = await getAccessToken();
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ content, inputType }),
    });
  } catch {
    throw new AnalysisApiError("The analysis server could not be reached. Check that the Worker is running.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = typeof payload === "object" && payload !== null
      ? payload as { error?: unknown; code?: unknown }
      : {};
    throw new AnalysisApiError(
      typeof error.error === "string" ? error.error : "AI analysis failed.",
      typeof error.code === "string" ? error.code : undefined,
    );
  }

  if (!isAnalysisResult(payload)) {
    throw new AnalysisApiError("The analysis server returned an invalid report.", "INVALID_REPORT");
  }
  return payload;
}

function isAnalysisResult(value: unknown): value is AnalysisResult {
  if (typeof value !== "object" || value === null) return false;
  const result = value as Partial<AnalysisResult>;
  return (
    typeof result.id === "string"
    && typeof result.riskScore === "number"
    && result.riskScore >= 0
    && result.riskScore <= 100
    && ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(String(result.riskLevel))
    && result.analysisMode === "ai"
    && Array.isArray(result.evidence)
    && Array.isArray(result.recommendedActions)
    && (result.urlReputation === undefined || (
      Array.isArray(result.urlReputation)
      && result.urlReputation.every(isUrlReputation)
    ))
    && (result.urlReputationSkipped === undefined
      || (Number.isInteger(result.urlReputationSkipped) && result.urlReputationSkipped >= 0))
  );
}

function isUrlReputation(value: unknown): value is UrlReputation {
  if (typeof value !== "object" || value === null) return false;
  const result = value as Partial<UrlReputation>;
  const statuses = ["reported", "scan_pending", "no_report", "not_configured", "rate_limited", "invalid_key", "unavailable"];
  const statKeys = ["harmless", "malicious", "suspicious", "undetected", "timeout"] as const;
  return (
    typeof result.url === "string"
    && typeof result.domain === "string"
    && statuses.includes(String(result.status))
    && typeof result.detail === "string"
    && (result.permalink === undefined || typeof result.permalink === "string")
    && (result.stats === undefined || (
      typeof result.stats === "object"
      && result.stats !== null
      && statKeys.every((key) => Number.isInteger(result.stats?.[key]))
    ))
  );
}
