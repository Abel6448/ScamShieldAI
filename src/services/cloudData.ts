import type { AnalysisResult, InputType } from "../types";
import { getAccessToken, supabase } from "./supabase";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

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
  const response = await fetch(`${API_BASE_URL}${path}`, {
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

export async function submitCommunityReport(report: {
  reportType: string;
  indicator: string;
  category: string;
  description: string;
}): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!data.user) throw new Error("Sign in to submit a community report.");

  const { error } = await supabase.from("community_reports").insert({
    report_type: report.reportType,
    indicator: report.indicator.trim(),
    category: report.category.trim(),
    description: report.description.trim(),
    reporter_id: data.user.id,
  });
  if (error) {
    if (error.code === "23505") throw new Error("This indicator has already been reported for this report type.");
    throw error;
  }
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
