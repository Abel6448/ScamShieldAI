const VIRUSTOTAL_API = "https://www.virustotal.com/api/v3/urls/";
const VIRUSTOTAL_SCAN_API = "https://www.virustotal.com/api/v3/urls";
const MAX_URLS_PER_REQUEST = 2;
const MAX_URL_LENGTH = 2048;
const MAX_RESPONSE_BYTES = 128 * 1024;

export interface VirusTotalUrlResult {
  url: string;
  domain: string;
  status: "reported" | "scan_pending" | "no_report" | "not_configured" | "rate_limited" | "invalid_key" | "unavailable";
  stats?: {
    harmless: number;
    malicious: number;
    suspicious: number;
    undetected: number;
    timeout: number;
  };
  permalink?: string;
  detail: string;
}

export interface VirusTotalLookupResult {
  results: VirusTotalUrlResult[];
  skipped: number;
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (
    host === "localhost"
    || host === "example.com"
    || host.endsWith(".example.com")
    || host === "example.net"
    || host.endsWith(".example.net")
    || host === "example.org"
    || host.endsWith(".example.org")
    || /\.(?:localhost|local|internal|test|invalid|example)$/.test(host)
  ) {
    return true;
  }

  if (host.includes(":")) return true;

  const octets = host.split(".");
  if (octets.length !== 4 || octets.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) {
    return false;
  }

  const [first, second] = octets.map(Number);
  return first === 0
    || first === 10
    || first === 127
    || (first === 169 && second === 254)
    || (first === 172 && second >= 16 && second <= 31)
    || (first === 192 && second === 168)
    || (first === 192 && second === 0)
    || (first === 100 && second >= 64 && second <= 127)
    || (first === 198 && (second === 18 || second === 19 || second === 51))
    || (first === 203 && second === 0 && octets[2] === "113")
    || first >= 224;
}

function parsePublicUrl(candidate: string): URL | null {
  const withoutTrailingPunctuation = candidate.replace(/[.,!?;:)\]}]+$/g, "");
  const withScheme = /^https?:\/\//i.test(withoutTrailingPunctuation)
    ? withoutTrailingPunctuation
    : `https://${withoutTrailingPunctuation}`;

  try {
    const parsed = new URL(withScheme);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:")
      || parsed.username
      || parsed.password
      || parsed.href.length > MAX_URL_LENGTH
      || !parsed.hostname.includes(".")
      || isPrivateOrLocalHost(parsed.hostname)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractUrls(content: string): { urls: URL[]; skipped: number } {
  const candidates = content.match(
    /(?:https?:\/\/|www\.)[^\s<>"'`]+|(?<![@\w.-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?:\/[^\s<>"'`]*)?/gi,
  ) ?? [];
  const urls = new Map<string, URL>();

  for (const candidate of candidates) {
    const parsed = parsePublicUrl(candidate);
    if (parsed) urls.set(parsed.href, parsed);
  }

  const uniqueUrls = [...urls.values()];
  return {
    urls: uniqueUrls.slice(0, MAX_URLS_PER_REQUEST),
    skipped: Math.max(0, uniqueUrls.length - MAX_URLS_PER_REQUEST),
  };
}

function encodeUrlId(url: string): string {
  const bytes = new TextEncoder().encode(url);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseStats(value: unknown): VirusTotalUrlResult["stats"] | null {
  if (!isRecord(value)) return null;
  const names = ["harmless", "malicious", "suspicious", "undetected", "timeout"] as const;
  const stats: NonNullable<VirusTotalUrlResult["stats"]> = {
    harmless: 0,
    malicious: 0,
    suspicious: 0,
    undetected: 0,
    timeout: 0,
  };
  for (const name of names) {
    const count = value[name];
    if (typeof count !== "number" || !Number.isInteger(count) || count < 0) return null;
    stats[name] = count;
  }
  return stats;
}

async function readJson(response: Response): Promise<unknown | null> {
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > MAX_RESPONSE_BYTES) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function providerErrorResult(
  status: number,
  base: { url: string; domain: string },
): VirusTotalUrlResult | null {
  if (status === 429) {
    return {
      ...base,
      status: "rate_limited",
      detail: "VirusTotal's free API rate limit was reached. This URL was not checked.",
    };
  }
  if (status === 401 || status === 403) {
    return {
      ...base,
      status: "invalid_key",
      detail: "VirusTotal rejected its API key. Check the Worker secret configuration.",
    };
  }
  return null;
}

async function lookupUrl(url: URL, apiKey?: string): Promise<VirusTotalUrlResult> {
  const base = {
    url: url.href,
    domain: url.hostname,
  };

  if (!apiKey) {
    return {
      ...base,
      status: "not_configured",
      detail: "VirusTotal is not configured. Add VIRUSTOTAL_API_KEY to the Worker to check this link.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(`${VIRUSTOTAL_API}${encodeUrlId(url.href)}`, {
      headers: { "x-apikey": apiKey },
      signal: controller.signal,
    });

    if (response.status === 404) {
      const scanResponse = await fetch(VIRUSTOTAL_SCAN_API, {
        method: "POST",
        headers: {
          "x-apikey": apiKey,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ url: url.href }),
        signal: controller.signal,
      });
      const scanError = providerErrorResult(scanResponse.status, base);
      if (scanError) return scanError;
      if (!scanResponse.ok) {
        return {
          ...base,
          status: "unavailable",
          detail: "VirusTotal could not submit this URL for scanning.",
        };
      }

      const scanPayload = await readJson(scanResponse);
      if (!isRecord(scanPayload) || !isRecord(scanPayload.data) || !isRecord(scanPayload.data.attributes)) {
        return {
          ...base,
          status: "unavailable",
          detail: "VirusTotal returned an invalid scan response.",
        };
      }
      const scanStats = parseStats(scanPayload.data.attributes.stats);
      if (scanStats) {
        return {
          ...base,
          status: "reported",
          stats: scanStats,
          detail: "VirusTotal engine verdict counts are shown below. No detections are not proof that a URL is safe.",
        };
      }
      return {
        ...base,
        status: "scan_pending",
        detail: "VirusTotal accepted this URL for scanning. Results are not ready yet; re-analyze later to check again.",
      };
    }
    const providerError = providerErrorResult(response.status, base);
    if (providerError) return providerError;
    if (!response.ok) {
      return {
        ...base,
        status: "unavailable",
        detail: "VirusTotal could not check this URL right now.",
      };
    }

    const payload = await readJson(response);
    if (!payload) {
      return {
        ...base,
        status: "unavailable",
        detail: "VirusTotal returned an invalid report for this URL.",
      };
    }
    if (!isRecord(payload) || !isRecord(payload.data) || !isRecord(payload.data.attributes)) {
      return {
        ...base,
        status: "unavailable",
        detail: "VirusTotal returned an invalid report for this URL.",
      };
    }

    const stats = parseStats(payload.data.attributes.last_analysis_stats);
    if (!stats) {
      return {
        ...base,
        status: "no_report",
        detail: "VirusTotal does not have completed detection counts for this URL. This does not mean it is safe.",
      };
    }

    const id = payload.data.id;
    return {
      ...base,
      status: "reported",
      stats,
      ...(typeof id === "string" ? { permalink: `https://www.virustotal.com/gui/url/${encodeURIComponent(id)}` } : {}),
      detail: "VirusTotal engine verdict counts are shown below. No detections are not proof that a URL is safe.",
    };
  } catch {
    return {
      ...base,
      status: "unavailable",
      detail: "VirusTotal could not be reached. This URL remains unverified.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function inspectUrlsWithVirusTotal(
  content: string,
  apiKey?: string,
): Promise<VirusTotalLookupResult> {
  const { urls, skipped } = extractUrls(content);
  const results = await Promise.all(urls.map((url) => lookupUrl(url, apiKey)));
  return { results, skipped };
}
