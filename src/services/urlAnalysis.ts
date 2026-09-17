import type { UrlFinding } from "../types";
import { IP_ADDRESS_PATTERN, SUSPICIOUS_TLDS, URL_SHORTENERS, MISLEADING_KEYWORDS } from "./indicatorDictionary";

/**
 * Parses and inspects a URL's structure for common phishing-link patterns.
 * This never claims a URL is "safe" — only that fewer risk indicators were found.
 */
export function analyzeURL(rawUrl: string): UrlFinding {
  const trimmed = rawUrl.trim();
  const issues: string[] = [];

  let protocol: "http" | "https" | "unknown" = "unknown";
  let hostname = "";
  let candidate = trimmed;

  if (!/^https?:\/\//i.test(candidate)) {
    // No scheme provided — assume http for parsing purposes, but flag it.
    candidate = "http://" + candidate;
    issues.push("No protocol specified in the input (treated as unencrypted for analysis).");
  }

  try {
    const parsed = new URL(candidate);
    hostname = parsed.hostname.toLowerCase();
    protocol = parsed.protocol.replace(":", "") as "http" | "https";
  } catch {
    issues.push("URL could not be parsed — it may be malformed or incomplete.");
    return {
      url: rawUrl,
      protocol: "unknown",
      domain: rawUrl,
      isShortener: false,
      isIpAddress: false,
      subdomainCount: 0,
      suspiciousTld: false,
      hasSuspiciousChars: false,
      misleadingKeywordInDomain: false,
      issues,
    };
  }

  if (protocol === "http") {
    issues.push("Uses HTTP instead of HTTPS — the connection is not encrypted.");
  }

  const isIpAddress = IP_ADDRESS_PATTERN.test(hostname);
  if (isIpAddress) {
    issues.push("Uses a raw IP address instead of a domain name, which legitimate services rarely do.");
  }

  const isShortener = URL_SHORTENERS.some((s) => hostname === s || hostname.endsWith("." + s));
  if (isShortener) {
    issues.push("Uses a URL shortener, which hides the true destination address.");
  }

  const labels = hostname.split(".").filter(Boolean);
  const subdomainCount = Math.max(0, labels.length - 2);
  if (subdomainCount >= 3) {
    issues.push("Has an unusually high number of subdomains, a technique used to disguise the real domain.");
  }

  const tld = labels[labels.length - 1] || "";
  const suspiciousTld = SUSPICIOUS_TLDS.includes(tld);
  if (suspiciousTld) {
    issues.push(`Uses the ".${tld}" top-level domain, which is disproportionately associated with spam and scam campaigns.`);
  }

  const hasSuspiciousChars = /[%@]/.test(hostname) || /-{2,}/.test(hostname) || /\d{4,}/.test(hostname);
  if (hasSuspiciousChars) {
    issues.push("Contains unusual characters or number sequences in the domain name.");
  }

  const registrableLabel = labels.length >= 2 ? labels[labels.length - 2] : hostname;
  const misleadingKeywordInDomain = MISLEADING_KEYWORDS.some(
    (kw) => registrableLabel.includes(kw) && registrableLabel !== kw
  );
  if (misleadingKeywordInDomain) {
    issues.push("Domain name embeds a trusted brand or security-related keyword alongside other text, a common impersonation trick.");
  }

  if (issues.length === 0) {
    issues.push("No structural red flags detected in the URL itself. Further verification is still recommended.");
  }

  return {
    url: rawUrl,
    protocol,
    domain: hostname,
    isShortener,
    isIpAddress,
    subdomainCount,
    suspiciousTld,
    hasSuspiciousChars,
    misleadingKeywordInDomain,
    issues,
  };
}

/** Converts URL structural findings into extra weighted risk points for the main engine. */
export function scoreUrlFinding(finding: UrlFinding): number {
  let score = 0;
  if (finding.protocol === "http") score += 10;
  if (finding.isIpAddress) score += 25;
  if (finding.isShortener) score += 15;
  if (finding.subdomainCount >= 3) score += 12;
  if (finding.suspiciousTld) score += 18;
  if (finding.hasSuspiciousChars) score += 10;
  if (finding.misleadingKeywordInDomain) score += 20;
  return score;
}
