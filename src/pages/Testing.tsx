import { useState } from "react";
import { PlayCircle, CheckCircle2, XCircle } from "lucide-react";
import { TEST_CASES } from "../data/testCases";
import { runAnalysis } from "../services/analysisEngine";
import type { TestRunResult } from "../types";
import RiskBadge from "../components/RiskBadge";

export default function Testing() {
  const [runs, setRuns] = useState<TestRunResult[]>([]);
  const [hasRun, setHasRun] = useState(false);

  function runAll() {
    const results: TestRunResult[] = TEST_CASES.map((tc) => {
      const result = runAnalysis(tc.content, tc.inputType);
      const passed = result.riskLevel === tc.expectedLevel && result.category === tc.expectedCategory;
      return { testCase: tc, result, passed };
    });
    setRuns(results);
    setHasRun(true);
  }

  const passCount = runs.filter((r) => r.passed).length;

  return (
    <div className="mx-auto max-w-4xl px-6 py-10 lg:px-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text">Testing mode</h1>
          <p className="mt-2 text-sm text-muted">
            Predefined test cases used to verify the analysis engine during development and demonstration.
          </p>
        </div>
        <button
          onClick={runAll}
          className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink"
        >
          <PlayCircle size={16} /> Run all tests
        </button>
      </div>

      {hasRun && (
        <div className="mt-6 rounded-lg border border-line bg-panel-2 px-4 py-3 text-sm text-muted">
          <span className="font-mono-num font-semibold text-text">{passCount}</span> / {runs.length} test cases passed
        </div>
      )}

      <div className="mt-6 space-y-3">
        {TEST_CASES.map((tc) => {
          const run = runs.find((r) => r.testCase.id === tc.id);
          return (
            <div key={tc.id} className="rounded-xl border border-line bg-panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-text">{tc.title}</h3>
                  <p className="mt-1 text-xs text-faint">
                    Expected: {tc.expectedCategory} · {tc.expectedLevel}
                  </p>
                </div>
                {run && (
                  <span
                    className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                      run.passed
                        ? "border-risk-low/30 bg-risk-low/10 text-risk-low"
                        : "border-risk-critical/30 bg-risk-critical/10 text-risk-critical"
                    }`}
                  >
                    {run.passed ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                    {run.passed ? "PASS" : "FAIL"}
                  </span>
                )}
              </div>
              <p className="mt-3 rounded-md bg-panel-2 p-3 font-mono text-xs leading-relaxed text-faint">
                {tc.content}
              </p>
              {run && (
                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line-soft pt-3">
                  <span className="text-xs text-muted">Actual:</span>
                  <RiskBadge level={run.result.riskLevel} />
                  <span className="text-xs text-muted">{run.result.category}</span>
                  <span className="font-mono-num text-xs text-faint">Score {run.result.riskScore}/100</span>
                  <span className="text-xs text-faint">{run.result.indicators.length} indicators</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
