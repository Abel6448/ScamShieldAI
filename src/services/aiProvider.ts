import type { AnalysisResult, InputType } from "../types";
import { runAnalysis } from "./analysisEngine";

/**
 * AIProvider abstraction (see docs/ai-analysis.md).
 *
 *   AIProvider
 *     ├── LocalAnalysisProvider   (default — no API key, fully deterministic)
 *     └── OptionalLLMProvider     (stub — only activates if an API key is
 *                                  supplied via environment variables on a
 *                                  server-side route; never called from the
 *                                  browser directly)
 *
 * The app always works with zero configuration via LocalAnalysisProvider.
 * OptionalLLMProvider is a placeholder interface for a future enhancement
 * where a backend route calls a real LLM to refine the explanation text.
 * No API key is ever read or exposed in this frontend code.
 */
export interface AIProvider {
  name: string;
  analyze(text: string, inputType: InputType): Promise<AnalysisResult> | AnalysisResult;
}

export class LocalAnalysisProvider implements AIProvider {
  name = "Local Deterministic Analysis Engine";
  analyze(text: string, inputType: InputType): AnalysisResult {
    return runAnalysis(text, inputType);
  }
}

/**
 * Placeholder for a future server-backed LLM provider. Intentionally unused
 * unless a backend endpoint (e.g. /api/analyze) is implemented and an API key
 * is configured server-side. Left here to document the extension point
 * requested by the project brief.
 */
export class OptionalLLMProvider implements AIProvider {
  name = "Optional LLM Provider (not configured)";
  async analyze(text: string, inputType: InputType): Promise<AnalysisResult> {
    // In a full deployment this would POST to a server route such as
    // `/api/analyze`, which reads process.env.LLM_API_KEY server-side and
    // blends the model's output with the local engine's structured indicators.
    // Falls back to the local engine so the app never breaks without a key.
    return new LocalAnalysisProvider().analyze(text, inputType);
  }
}

export const activeProvider: AIProvider = new LocalAnalysisProvider();
