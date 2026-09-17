import type { AnalysisResult, FeedbackEntry } from "../types";

const HISTORY_KEY = "scamshield_history_v1";
const FEEDBACK_KEY = "scamshield_feedback_v1";
const MAX_HISTORY = 200;

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getHistory(): AnalysisResult[] {
  return safeParse<AnalysisResult[]>(localStorage.getItem(HISTORY_KEY), []);
}

export function saveToHistory(result: AnalysisResult): void {
  const current = getHistory();
  const next = [result, ...current].slice(0, MAX_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

export function deleteFromHistory(id: string): void {
  const next = getHistory().filter((r) => r.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

export function clearHistory(): void {
  localStorage.setItem(HISTORY_KEY, JSON.stringify([]));
}

export function getFeedback(): FeedbackEntry[] {
  return safeParse<FeedbackEntry[]>(localStorage.getItem(FEEDBACK_KEY), []);
}

export function saveFeedback(entry: FeedbackEntry): void {
  const current = getFeedback();
  localStorage.setItem(FEEDBACK_KEY, JSON.stringify([entry, ...current]));
}
