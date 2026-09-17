import { useState } from "react";
import { CheckSquare, Square, ThumbsUp, ThumbsDown, Globe2 } from "lucide-react";
import type { AnalysisResult } from "../types";
import RiskGauge from "./RiskGauge";
import RiskBadge from "./RiskBadge";
import IndicatorCard from "./IndicatorCard";
import { saveFeedback } from "../services/storage";

export default function ResultsPanel({ result }: { result: AnalysisResult }) {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [feedbackGiven, setFeedbackGiven] = useState<"yes" | "no" | null>(null);
  const [comment, setComment] = useState("");
  const [commentSaved, setCommentSaved] = useState(false);

  function toggle(item: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      return next;
    });
  }

  function giveFeedback(helpful: boolean) {
    setFeedbackGiven(helpful ? "yes" : "no");
    saveFeedback({
      id: crypto.randomUUID(),
      analysisId: result.id,
      createdAt: new Date().toISOString(),
      helpful,
    });
  }

  function submitComment() {
    if (!comment.trim()) return;
    saveFeedback({
      id: crypto.randomUUID(),
      analysisId: result.id,
      createdAt: new Date().toISOString(),
      helpful: feedbackGiven === "yes",
      comment: comment.trim(),
    });
    setCommentSaved(true);
  }

  return (
    <div className="space-y-6">
      {/* Score header */}
      <div className="flex flex-col items-center gap-6 rounded-xl border border-line bg-panel p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-6">
          <RiskGauge score={result.riskScore} level={result.riskLevel} size={140} />
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wide text-faint">Scam Risk Score</p>
            <div className="mt-1.5">
              <RiskBadge level={result.riskLevel} className="text-sm" />
            </div>
            <p className="mt-2 text-sm text-muted">{result.category}</p>
          </div>
        </div>
        <div className="flex gap-6 text-center sm:text-right">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wide text-faint">Confidence</p>
            <p className="mt-1 text-sm font-medium text-text">{result.confidence}</p>
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wide text-faint">Indicators</p>
            <p className="mt-1 text-sm font-medium text-text">{result.indicators.length} found</p>
          </div>
        </div>
      </div>

      {/* URL structural findings */}
      {result.urlFinding && (
        <div className="rounded-xl border border-line bg-panel p-5">
          <div className="flex items-center gap-2">
            <Globe2 size={15} className="text-brand" />
            <h3 className="text-sm font-semibold text-text">URL structure analysis</h3>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-faint">Domain</p>
              <p className="mt-1 truncate font-mono text-xs text-text">{result.urlFinding.domain}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-faint">Protocol</p>
              <p className={`mt-1 font-mono text-xs ${result.urlFinding.protocol === "https" ? "text-risk-low" : "text-risk-high"}`}>
                {result.urlFinding.protocol.toUpperCase()}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-faint">Shortener</p>
              <p className="mt-1 font-mono text-xs text-text">{result.urlFinding.isShortener ? "Yes" : "No"}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-faint">Subdomains</p>
              <p className="mt-1 font-mono text-xs text-text">{result.urlFinding.subdomainCount}</p>
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            {result.urlFinding.issues.map((issue, i) => (
              <p key={i} className="text-sm leading-relaxed text-muted">
                • {issue}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Why this was flagged */}
      <div>
        <h3 className="text-sm font-semibold text-text">Why this was flagged</h3>
        {result.indicators.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No specific scam-language indicators were detected.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {result.indicators.map((ind) => (
              <IndicatorCard key={ind.id} indicator={ind} />
            ))}
          </div>
        )}
      </div>

      {/* AI Explanation */}
      <div className="rounded-xl border border-line bg-panel p-5">
        <h3 className="text-sm font-semibold text-text">AI explanation</h3>
        <p className="mt-2.5 text-sm leading-relaxed text-muted">{result.explanation}</p>
      </div>

      {/* Recommendation */}
      <div className="rounded-xl border border-brand/25 bg-brand/[0.06] p-5">
        <h3 className="text-sm font-semibold text-text">Recommended action</h3>
        <p className="mt-2.5 text-sm leading-relaxed text-text/90">{result.recommendation}</p>
      </div>

      {/* Safety checklist */}
      <div className="rounded-xl border border-line bg-panel p-5">
        <h3 className="text-sm font-semibold text-text">Safety checklist</h3>
        <div className="mt-3 space-y-2">
          {result.checklist.map((item) => (
            <button
              key={item}
              onClick={() => toggle(item)}
              className="flex w-full items-start gap-2.5 rounded-md p-1.5 text-left text-sm text-muted hover:bg-panel-2"
            >
              {checked.has(item) ? (
                <CheckSquare size={16} className="mt-0.5 shrink-0 text-brand" />
              ) : (
                <Square size={16} className="mt-0.5 shrink-0 text-faint" />
              )}
              <span className={checked.has(item) ? "text-faint line-through" : ""}>{item}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Feedback */}
      <div className="rounded-xl border border-line bg-panel p-5">
        <h3 className="text-sm font-semibold text-text">Was this analysis helpful?</h3>
        {feedbackGiven === null ? (
          <div className="mt-3 flex gap-3">
            <button
              onClick={() => giveFeedback(true)}
              className="inline-flex items-center gap-2 rounded-md border border-line px-4 py-2 text-sm text-muted hover:border-risk-low/40 hover:text-risk-low"
            >
              <ThumbsUp size={14} /> Yes
            </button>
            <button
              onClick={() => giveFeedback(false)}
              className="inline-flex items-center gap-2 rounded-md border border-line px-4 py-2 text-sm text-muted hover:border-risk-critical/40 hover:text-risk-critical"
            >
              <ThumbsDown size={14} /> No
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <p className="text-sm text-muted">Thanks for the feedback.</p>
            {!commentSaved && (
              <div className="flex gap-2">
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="What could be improved? (optional)"
                  className="flex-1 rounded-md border border-line bg-panel-2 px-3 py-2 text-sm text-text outline-none focus:border-brand/50"
                />
                <button
                  onClick={submitComment}
                  className="rounded-md border border-line px-3 py-2 text-sm text-muted hover:text-text"
                >
                  Send
                </button>
              </div>
            )}
            {commentSaved && <p className="text-xs text-brand">Comment saved — thank you.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
