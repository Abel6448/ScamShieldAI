import type { AnalysisResult, InputType } from "../types";
import { getApiUrl } from "./apiConfig";
import { getAccessToken, supabase } from "./supabase";

export interface CommunityReport {
  id: string;
  report_type: string;
  indicator: string;
  description: string;
  category: string;
  reported_at: string;
  verification_status: string;
  report_count: number;
}

export interface CommunityReportSubmission {
  reportId: string;
  reportCount: number;
  alreadyReported: boolean;
}

export function reportStatusLabel(status: string): string {
  switch (status) {
    case "unverified":
      return "Unverified";
    case "reviewed":
      return "Reviewed · not confirmed";
    case "confirmed":
      return "Confirmed";
    case "rejected":
      return "Rejected";
    default:
      return "Status unavailable";
  }
}

interface CloudHistoryItem {
  id: string;
  scan_type: InputType;
  input_preview: string;
  risk_score: number;
  risk_level: AnalysisResult["riskLevel"];
  classification: "SAFE" | "SUSPICIOUS" | "SCAM";
  analysis_result: AnalysisResult;
  created_at: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken();
  const response = await fetch(getApiUrl(path), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
      ? body.error
      : "The server request failed.";
    throw new Error(message);
  }
  return body as T;
}

export async function getCloudHistory(): Promise<AnalysisResult[]> {
  const records = await request<CloudHistoryItem[]>("/api/history");
  return records.map((record) => ({
    ...record.analysis_result,
    id: record.analysis_result.id || record.id,
    inputType: record.scan_type,
    inputPreview: record.input_preview,
    fullInput: "",
    riskScore: record.risk_score,
    riskLevel: record.risk_level,
    classification: record.classification,
    createdAt: record.created_at,
  }));
}

export async function deleteCloudHistory(id: string): Promise<void> {
  await request(`/api/history/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function getCommunityReports(query = ""): Promise<CommunityReport[]> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const search = query.trim().replace(/[%_\\]/g, "\\$&").slice(0, 80);
  const columns = "id,report_type,indicator,description,category,reported_at,verification_status,report_count";
  if (!search) {
    const { data, error } = await supabase
      .from("community_reports")
      .select(columns)
      .order("reported_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return data;
  }

  const pattern = `%${search}%`;
  const results = await Promise.all([
    supabase.from("community_reports").select(columns).ilike("indicator", pattern).limit(100),
    supabase.from("community_reports").select(columns).ilike("description", pattern).limit(100),
    supabase.from("community_reports").select(columns).ilike("category", pattern).limit(100),
  ]);
  const failedQuery = results.find((result) => result.error);
  if (failedQuery?.error) throw failedQuery.error;
  const uniqueReports = new Map<string, CommunityReport>();
  for (const result of results) {
    for (const report of result.data ?? []) uniqueReports.set(report.id, report);
  }
  return Array.from(uniqueReports.values())
    .sort((a, b) => Date.parse(b.reported_at) - Date.parse(a.reported_at))
    .slice(0, 100);
}

export async function getUrlCommunityReport(domain: string): Promise<CommunityReport | null> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const normalizedDomain = domain.trim().toLowerCase();
  const { data, error } = await supabase
    .from("community_reports")
    .select("id,report_type,indicator,description,category,reported_at,verification_status,report_count")
    .eq("report_type", "url")
    .eq("indicator", normalizedDomain)
    .maybeSingle();
  if (error) throw error;
  return data;
}

function normalizeReportIndicator(reportType: string, indicator: string): string {
  const trimmed = indicator.trim();
  if (reportType !== "url") return trimmed;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(candidate);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || !url.hostname.includes(".")) throw new Error();
    return url.hostname.toLowerCase();
  } catch {
    throw new Error("Enter a valid website domain or HTTP(S) URL to report.");
  }
}

export async function submitCommunityReport(report: {
  reportType: string;
  indicator: string;
  category: string;
  description: string;
}): Promise<CommunityReportSubmission> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!data.user) throw new Error("Sign in to submit a community report.");

  const { data: result, error } = await supabase.rpc("record_community_report", {
    p_report_type: report.reportType,
    p_indicator: normalizeReportIndicator(report.reportType, report.indicator),
    p_category: report.category.trim(),
    p_description: report.description.trim(),
  });
  if (error) throw error;
  const submission = result[0];
  if (
    !submission
    || typeof submission.report_id !== "string"
    || !Number.isInteger(submission.report_count)
    || submission.report_count < 1
    || typeof submission.already_reported !== "boolean"
  ) {
    throw new Error("The report service returned an invalid response.");
  }
  return {
    reportId: submission.report_id,
    reportCount: submission.report_count,
    alreadyReported: submission.already_reported,
  };
}

export async function saveCloudFeedback(feedback: {
  scanId: string;
  helpful: boolean;
  comment?: string;
}): Promise<void> {
  const token = await getAccessToken();
  if (!token || !supabase) throw new Error("Sign in and configure Supabase to save account feedback.");
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Sign in to save account feedback.");

  const { error } = await supabase.from("feedback").insert({
    user_id: userData.user.id,
    scan_id: feedback.scanId,
    feedback_type: feedback.comment ? "comment" : feedback.helpful ? "helpful" : "not_helpful",
    feedback_text: feedback.comment ?? null,
  });
  if (error) throw error;
}
