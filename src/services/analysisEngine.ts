import type {
  AnalysisResult,
  Indicator,
  InputType,
  RiskLevel,
  ScamCategory,
} from "../types";
import { INDICATOR_RULES } from "./indicatorDictionary";
import { analyzeURL, scoreUrlFinding } from "./urlAnalysis";

/** Pulls out every matching indicator rule, with the specific text that triggered it. */
export function extractIndicators(text: string): Indicator[] {
  const found: Indicator[] = [];
  for (const rule of INDICATOR_RULES) {
    const matched: string[] = [];
    for (const pattern of rule.patterns) {
      const m = text.match(pattern);
      if (m) matched.push(m[0]);
    }
    if (matched.length > 0) {
      found.push({
        id: rule.id,
        title: rule.title,
        severity: rule.severity,
        weight: rule.weight,
        explanation: rule.explanation,
        matched: Array.from(new Set(matched)),
      });
    }
  }
  return found;
}

/**
 * Weighted, saturating risk score. Raw indicator weights sum, then a
 * diminishing-returns curve maps the sum onto 0-100 so that a handful of
 * high-severity signals reliably lands in HIGH/CRITICAL without a single
 * outlier keyword ever maxing the score out on its own.
 */
export function calculateRiskScore(indicators: Indicator[], extraPoints = 0): number {
  const rawSum = indicators.reduce((sum, i) => sum + i.weight, 0) + extraPoints;
  // Saturating curve: approaches 100 but needs multiple strong signals to get there.
  const saturated = 100 * (1 - Math.exp(-rawSum / 55));
  // A small bonus for signal diversity (multiple distinct indicator types compounding).
  const diversityBonus = Math.min(8, Math.max(0, indicators.length - 1) * 2);
  return Math.round(Math.min(100, saturated + diversityBonus));
}

export function classifyRisk(score: number): RiskLevel {
  if (score >= 80) return "CRITICAL";
  if (score >= 55) return "HIGH";
  if (score >= 28) return "MEDIUM";
  return "LOW";
}

export function classifyCategory(indicators: Indicator[], inputType: InputType): ScamCategory {
  const ids = new Set(indicators.map((i) => i.id));

  if (inputType === "url") return "Malicious Link";
  if (
    inputType === "payment" &&
    (ids.has("financial-transfer") || ids.has("financial-bank") || ids.has("credential-otp") || ids.has("credential-pin-cvv"))
  ) {
    return "Payment / UPI Fraud";
  }
  if (inputType === "job" && (ids.has("job-wfh") || ids.has("financial-transfer"))) return "Fake Job Offer";
  if (ids.has("credential-otp") || ids.has("credential-pin-cvv")) return "Phishing";
  if (ids.has("reward-prize")) return "Lottery / Reward Scam";
  if (ids.has("financial-transfer")) return "Payment / UPI Fraud";
  if (ids.has("impersonation-authority")) return "Impersonation";
  if (ids.has("link-click")) return "Malicious Link";
  if (indicators.length === 0) return "Uncategorized / Likely Legitimate";
  return "Phishing";
}

export function generateExplanation(indicators: Indicator[], level: RiskLevel): string {
  if (indicators.length === 0) {
    return "No significant scam indicators were detected in this content. It reads as a routine, low-risk message, though no automated tool can guarantee that with certainty.";
  }

  const top = [...indicators].sort((a, b) => b.weight - a.weight).slice(0, 4);
  const clauses = top.map((i) => i.title.toLowerCase());
  const joined =
    clauses.length === 1
      ? clauses[0]
      : clauses.slice(0, -1).join(", ") + " and " + clauses[clauses.length - 1];

  const intensity =
    level === "CRITICAL"
      ? "This content shows a strong, coordinated pattern of social-engineering tactics."
      : level === "HIGH"
      ? "This content shows several concerning patterns commonly used in scams."
      : level === "MEDIUM"
      ? "This content shows some patterns worth treating with caution."
      : "This content shows a small number of minor patterns.";

  return `${intensity} Specifically, it involves ${joined}. Messages that combine multiple pressure tactics like these are disproportionately likely to be fraudulent, because legitimate organizations rarely need to rush a recipient into acting before they can verify a request.`;
}

export function generateRecommendation(level: RiskLevel, indicators: Indicator[]): string {
  const ids = new Set(indicators.map((i) => i.id));
  const lines: string[] = [];

  if (ids.has("credential-otp") || ids.has("credential-pin-cvv")) {
    lines.push("Do not share your OTP, PIN, password, or CVV with anyone — no legitimate organization will ever ask for these.");
  }
  if (ids.has("link-click")) {
    lines.push("Do not click the link. Navigate to the organization's official site or app directly instead.");
  }
  if (ids.has("financial-transfer") || ids.has("financial-bank")) {
    lines.push("Do not transfer money or pay any 'fee' until you have verified the request through an official channel.");
  }
  if (ids.has("job-wfh")) {
    lines.push("Be wary of any job that asks you to pay a fee before you start — legitimate employers do not charge candidates.");
  }
  if (ids.has("impersonation-authority")) {
    lines.push("Contact the organization using a phone number or website you already trust, not one provided in the message.");
  }

  if (level === "LOW" && lines.length === 0) {
    return "No urgent action is needed. As a general habit, still avoid sharing sensitive information with unverified contacts.";
  }

  lines.push("If you have already shared details or sent money, contact your bank or the relevant platform immediately.");
  return lines.join(" ");
}

export function generateChecklist(indicators: Indicator[]): string[] {
  const ids = new Set(indicators.map((i) => i.id));
  const items: string[] = [];
  if (ids.has("credential-otp") || ids.has("credential-pin-cvv")) items.push("Do not share your OTP, PIN, password, or CVV.");
  if (ids.has("link-click")) items.push("Do not click any links in this message.");
  items.push("Verify the sender through an official, independently-found channel.");
  if (ids.has("financial-transfer") || ids.has("financial-bank") || ids.has("job-wfh")) {
    items.push("Do not send money or pay any fee based on this message alone.");
  }
  items.push("Report or block the sender if the request feels unsolicited.");
  return Array.from(new Set(items));
}

export function generateConfidence(indicators: Indicator[]): "Low" | "Moderate" | "High" {
  if (indicators.length >= 4) return "High";
  if (indicators.length >= 2) return "Moderate";
  return "Low";
}

function preview(text: string, max = 90): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max) + "…" : clean;
}

/**
 * Main entry point: analyzes any non-URL content type (message, email, job, payment).
 */
export function analyzeMessage(text: string, inputType: InputType): AnalysisResult {
  const trimmed = text.trim();
  const indicators = extractIndicators(trimmed);

  // Extremely short/empty input: treat as insufficient data rather than fabricating a verdict.
  if (trimmed.length === 0) {
    return buildResult(text, inputType, [], 0, undefined);
  }

  const score = calculateRiskScore(indicators);
  return buildResult(text, inputType, indicators, score, undefined);
}

/**
 * Entry point for URL/website analysis — combines structural URL checks with
 * any scam-language indicators present around the link (e.g. pasted alongside text).
 */
export function analyzeUrlInput(text: string): AnalysisResult {
  const trimmed = text.trim();
  const urlMatch = trimmed.match(/https?:\/\/\S+|(?:[\w-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/i);
  const urlString = urlMatch ? urlMatch[0] : trimmed;

  const finding = analyzeURL(urlString);
  const urlPoints = scoreUrlFinding(finding);

  // Also scan surrounding text (e.g. "click here to verify your account") for language indicators.
  const languageIndicators = extractIndicators(trimmed).filter((i) => i.id !== "link-click");
  const score = calculateRiskScore(languageIndicators, urlPoints);

  return buildResult(text, "url", languageIndicators, score, finding);
}

function buildResult(
  fullInput: string,
  inputType: InputType,
  indicators: Indicator[],
  score: number,
  urlFinding: ReturnType<typeof analyzeURL> | undefined
): AnalysisResult {
  const level = classifyRisk(score);
  const category = classifyCategory(indicators, inputType);
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    inputType,
    inputPreview: preview(fullInput),
    fullInput,
    riskScore: score,
    riskLevel: level,
    classification: score >= 55 ? "SCAM" : score >= 28 ? "SUSPICIOUS" : "SAFE",
    category,
    indicators: indicators.sort((a, b) => b.weight - a.weight),
    explanation: generateExplanation(indicators, level),
    recommendation: generateRecommendation(level, indicators),
    confidence: generateConfidence(indicators),
    urlFinding,
    checklist: generateChecklist(indicators),
  };
}

/** Single dispatch function used by the UI, regardless of tab selected. */
export function runAnalysis(text: string, inputType: InputType): AnalysisResult {
  if (inputType === "url") return analyzeUrlInput(text);
  return analyzeMessage(text, inputType);
}
