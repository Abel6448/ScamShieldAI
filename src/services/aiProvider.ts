import type { AnalysisResult, InputType } from "../types";
import { runAnalysis } from "./analysisEngine";

/** Local-only provider used when the user explicitly selects the fallback. */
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

export const activeProvider: AIProvider = new LocalAnalysisProvider();
