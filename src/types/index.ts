// Core domain types for ScamShield AI

export type InputType = "message" | "email" | "job" | "payment" | "url";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type IndicatorSeverity = "LOW" | "MEDIUM" | "HIGH";

export type ScamCategory =
  | "Phishing"
  | "Fake Job Offer"
  | "Payment / UPI Fraud"
  | "Impersonation"
  | "Malicious Link"
  | "Lottery / Reward Scam"
  | "Uncategorized / Likely Legitimate";

/** A single detected scam signal, with the raw weight it contributed. */
export interface Indicator {
  id: string;
  title: string;
  severity: IndicatorSeverity;
  weight: number;
  explanation: string;
  /** The keyword(s) or pattern that triggered this indicator, for transparency. */
  matched: string[];
}

export interface UrlFinding {
  url: string;
  protocol: "http" | "https" | "unknown";
  domain: string;
  isShortener: boolean;
  isIpAddress: boolean;
  subdomainCount: number;
  suspiciousTld: boolean;
  hasSuspiciousChars: boolean;
  misleadingKeywordInDomain: boolean;
  issues: string[];
}

export interface AnalysisResult {
  id: string;
  createdAt: string; // ISO timestamp
  inputType: InputType;
  inputPreview: string;
  fullInput: string;
  riskScore: number; // 0-100
  riskLevel: RiskLevel;
  category: ScamCategory;
  indicators: Indicator[];
  explanation: string;
  recommendation: string;
  confidence: "Low" | "Moderate" | "High";
  urlFinding?: UrlFinding;
  checklist: string[];
}

export interface FeedbackEntry {
  id: string;
  analysisId: string;
  createdAt: string;
  helpful: boolean;
  comment?: string;
}

export interface TestCase {
  id: string;
  title: string;
  inputType: InputType;
  content: string;
  expectedCategory: ScamCategory;
  expectedLevel: RiskLevel;
}

export interface TestRunResult {
  testCase: TestCase;
  result: AnalysisResult;
  passed: boolean;
}
