const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export function getApiUrl(path: string): string {
  if (!API_BASE_URL && import.meta.env.PROD) {
    throw new Error("VITE_API_BASE_URL is not configured for this deployment.");
  }
  return `${API_BASE_URL}${path}`;
}
