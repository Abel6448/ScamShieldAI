interface UrlHausResponse {
  query_status?: string;
  url_status?: string;
  threat?: string;
  tags?: string[];
}

export interface UrlThreatResult {
  status: "known_malicious" | "no_known_threat" | "unavailable" | "not_configured";
  source: "URLhaus";
  threat?: string;
  detail: string;
}

const URLHAUS_API = "https://urlhaus-api.abuse.ch/v1/url/";

function isPublicHttpUrl(value: string): URL | null {
  try {
    const candidate = /^https?:\/\//i.test(value) ? value : `http://${value}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function inspectUrl(rawUrl: string, authKey?: string): Promise<UrlThreatResult> {
  if (!authKey) {
    return {
      status: "not_configured",
      source: "URLhaus",
      detail: "URLhaus lookup is not configured. Structural checks are still available; no safety claim is made.",
    };
  }

  const parsed = isPublicHttpUrl(rawUrl);
  if (!parsed) {
    return {
      status: "unavailable",
      source: "URLhaus",
      detail: "The URL could not be safely submitted for threat-intelligence lookup.",
    };
  }

  try {
    const response = await fetch(URLHAUS_API, {
      method: "POST",
      headers: {
        "Auth-Key": authKey,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ url: parsed.toString() }),
    });
    if (!response.ok) throw new Error("URLhaus request failed");
    const result = await response.json() as UrlHausResponse;

    if (result.query_status === "ok") {
      return {
        status: "known_malicious",
        source: "URLhaus",
        threat: result.threat || result.tags?.join(", "),
        detail: "URLhaus reports a known malicious URL. Do not visit it.",
      };
    }
    if (result.query_status === "no_results") {
      return {
        status: "no_known_threat",
        source: "URLhaus",
        detail: "No match was found in URLhaus. This does not establish that the URL is safe.",
      };
    }
    return {
      status: "unavailable",
      source: "URLhaus",
      detail: "URLhaus could not verify this URL.",
    };
  } catch {
    return {
      status: "unavailable",
      source: "URLhaus",
      detail: "URLhaus is temporarily unavailable; the result is unverified.",
    };
  }
}
