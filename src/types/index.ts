// Core domain types for ScamShield AI

export type InputType = "message" | "email" | "job" | "payment" | "url" | "other";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type IndicatorSeverity = "LOW" | "MEDIUM" | "HIGH";

export type ScamCategory =
  | "Phishing"
  | "Fake Job Offer"
  | "Payment / UPI Fraud"
  | "QR Code / Payment Scam"
  | "Impersonation"
  | "Government Impersonation"
  | "Malicious Link"
  | "Lottery / Reward Scam"
  | "Fake Internship"
  | "Investment Scam"
  | "Cryptocurrency Scam"
  | "Romance Scam"
  | "Other Scam"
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

export interface UrlReputationStats {
  harmless: number;
  malicious: number;
  suspicious: number;
  undetected: number;
  timeout: number;
}

export interface UrlReputation {
  url: string;
  domain: string;
  status: "reported" | "scan_pending" | "no_report" | "not_configured" | "rate_limited" | "invalid_key" | "unavailable";
  stats?: UrlReputationStats;
  permalink?: string;
  detail: string;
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
  confidence: "Low" | "Moderate" | "High" | "LOW" | "MEDIUM" | "HIGH";
  urlFinding?: UrlFinding;
  urlReputation?: UrlReputation[];
  urlReputationSkipped?: number;
  checklist: string[];
  analysisMode?: "ai" | "rule-based";
  provider?: string;
  classification?: "SAFE" | "SUSPICIOUS" | "SCAM";
  summary?: string;
  detailedExplanation?: string;
  detectedIndicators?: string[];
  evidence?: string[];
  manipulationTechniques?: string[];
  recommendedActions?: string[];
  limitations?: string[];
  supportingRuleIndicators?: Indicator[];
  urlThreat?: {
    status: "known_malicious" | "no_known_threat" | "unavailable" | "not_configured";
    source: string;
    threat?: string;
    detail: string;
  };
  cloudHistorySaved?: boolean;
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
