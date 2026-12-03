import { useState } from "react";
import { CheckSquare, Square, ThumbsUp, ThumbsDown, Globe2, ExternalLink } from "lucide-react";
import type { AnalysisResult } from "../types";
import RiskGauge from "./RiskGauge";
import RiskBadge from "./RiskBadge";
import IndicatorCard from "./IndicatorCard";
import { saveFeedback } from "../services/storage";
import { saveCloudFeedback } from "../services/cloudData";

export default function ResultsPanel({ result }: { result: AnalysisResult }) {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [feedbackGiven, setFeedbackGiven] = useState<"yes" | "no" | null>(null);
  const [comment, setComment] = useState("");
  const [commentSaved, setCommentSaved] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const totalUrlEngines = result.urlReputation?.reduce((total, item) => item.stats
    ? total + item.stats.harmless + item.stats.malicious + item.stats.suspicious + item.stats.undetected + item.stats.timeout
    : total, 0) ?? 0;
  const flaggedUrlEngines = result.urlReputation?.reduce((total, item) => item.stats
    ? total + item.stats.malicious + item.stats.suspicious
    : total, 0) ?? 0;

  function toggle(item: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      return next;
    });
  }

  async function giveFeedback(helpful: boolean) {
    setFeedbackGiven(helpful ? "yes" : "no");
    saveFeedback({
      id: crypto.randomUUID(),
      analysisId: result.id,
      createdAt: new Date().toISOString(),
      helpful,
    });
    if (result.cloudHistorySaved) {
      try {
        await saveCloudFeedback({ scanId: result.id, helpful });
      } catch (error) {
        setFeedbackError(error instanceof Error ? error.message : "Cloud feedback could not be saved.");
      }
    }
  }

  async function submitComment() {
    if (!comment.trim()) return;
    saveFeedback({
      id: crypto.randomUUID(),
      analysisId: result.id,
      createdAt: new Date().toISOString(),
      helpful: feedbackGiven === "yes",
      comment: comment.trim(),
    });
    if (result.cloudHistorySaved) {
      try {
        await saveCloudFeedback({ scanId: result.id, helpful: feedbackGiven === "yes", comment: comment.trim() });
      } catch (error) {
        setFeedbackError(error instanceof Error ? error.message : "Cloud feedback could not be saved.");
      }
    }
    setCommentSaved(true);
  }

  return (
    <div className="space-y-6">
      {result.urlFinding ? (
        <section className="overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel-2 px-5 py-3">
            <p className="text-xs font-medium text-text">
              URL report <span className="text-faint">·</span> {new Date(result.createdAt).toLocaleString()}
            </p>
            <span className="rounded border border-line px-2 py-1 font-mono text-[10px] uppercase tracking-wide text-muted">
              {result.analysisMode === "ai" ? "AI-assisted" : "Local analysis"}
            </span>
          </div>
          <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(260px,0.85fr)]">
            <div className="flex min-w-0 items-center gap-5">
              <RiskGauge score={result.riskScore} level={result.riskLevel} size={112} />
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-wide text-faint">Scam risk overview</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <RiskBadge level={result.riskLevel} />
                  <span className="text-xs text-muted">{result.category}</span>
                </div>
                <p className="mt-3 break-all font-mono text-sm text-text">{result.urlFinding.url}</p>
                <p className="mt-1 break-all text-xs text-brand">{result.urlFinding.domain}</p>
              </div>
            </div>
            <div className="grid content-center gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-line-soft bg-panel-2 p-3">
                <p className="text-[10px] uppercase tracking-wide text-faint">VirusTotal detections</p>
                {totalUrlEngines > 0 ? (
                  <p className={`mt-1 font-mono-num text-xl font-semibold ${flaggedUrlEngines > 0 ? "text-risk-high" : "text-risk-low"}`}>
                    {flaggedUrlEngines}<span className="text-sm font-normal text-muted"> / {totalUrlEngines}</span>
                  </p>
                ) : (
                  <p className="mt-1 text-sm font-medium text-muted">No completed report</p>
                )}
                <p className="mt-1 text-[11px] text-faint">malicious or suspicious engines</p>
              </div>
              <div className="rounded-lg border border-line-soft bg-panel-2 p-3">
                <p className="text-[10px] uppercase tracking-wide text-faint">URLhaus</p>
                <p className={`mt-1 text-sm font-semibold ${
                  result.urlThreat?.status === "known_malicious" ? "text-risk-critical"
                    : result.urlThreat?.status === "no_known_threat" ? "text-risk-low"
                      : "text-risk-medium"
                }`}>
                  {result.urlThreat?.status === "known_malicious" ? "Threat found"
                    : result.urlThreat?.status === "no_known_threat" ? "No known threat"
                      : result.urlThreat?.status === "not_configured" ? "Not configured"
                      : "Unavailable"}
                </p>
                <p className="mt-1 text-[11px] text-faint">independent threat lookup</p>
              </div>
              <div className="rounded-lg border border-line-soft bg-panel-2 p-3">
                <p className="text-[10px] uppercase tracking-wide text-faint">Connection</p>
                <p className={`mt-1 text-sm font-medium ${result.urlFinding.protocol === "https" ? "text-risk-low" : "text-risk-high"}`}>
                  {result.urlFinding.protocol.toUpperCase()}
                </p>
              </div>
              <div className="rounded-lg border border-line-soft bg-panel-2 p-3">
                <p className="text-[10px] uppercase tracking-wide text-faint">Confidence</p>
                <p className="mt-1 text-sm font-medium text-text">{result.confidence}</p>
              </div>
            </div>
          </div>
          {result.summary && (
            <div className="border-t border-line px-5 py-4">
              <h3 className="text-xs font-semibold text-text">Summary</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{result.summary}</p>
            </div>
          )}
          <p className="border-t border-line-soft px-5 py-2.5 text-[11px] leading-relaxed text-faint">
            Aggregated reputation is a signal, not a guarantee. A clean or unavailable result does not prove a link is safe.
          </p>
        </section>
      ) : (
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
      )}

      {result.analysisMode && !result.urlFinding && (
        <p className="text-xs text-muted">
          Analysis method:{" "}
          <span className={result.analysisMode === "ai" ? "font-semibold text-brand" : "font-semibold text-risk-medium"}>
            {result.analysisMode === "ai" ? "AI-assisted (Groq)" : "Local rule-based fallback"}
          </span>
          {result.classification && <> · Classification: <strong>{result.classification}</strong></>}
        </p>
      )}
      {result.cloudHistorySaved === false && (
        <p role="status" className="text-xs text-risk-medium">
          The analysis succeeded, but cloud history could not be saved. You can still view it in this browser's history.
        </p>
      )}
      {result.summary && !result.urlFinding && (
        <div className="rounded-xl border border-line bg-panel p-5">
          <h3 className="text-sm font-semibold text-text">Summary</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{result.summary}</p>
        </div>
      )}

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
      {result.urlThreat && (
        <div className="rounded-xl border border-line bg-panel p-5">
          <h3 className="text-sm font-semibold text-text">Threat intelligence · {result.urlThreat.source}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{result.urlThreat.detail}</p>
          {result.urlThreat.threat && <p className="mt-1 text-xs text-risk-high">Threat: {result.urlThreat.threat}</p>}
        </div>
      )}
      {result.urlReputation && result.urlReputation.length > 0 && (
        <div className="rounded-xl border border-line bg-panel p-5">
          <div className="flex items-center gap-2">
            <Globe2 size={15} className="text-brand" />
            <h3 className="text-sm font-semibold text-text">Link reputation · VirusTotal</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-faint">
            Engine detections are not a definitive safety score. VirusTotal may add queried URLs to its community dataset.
          </p>
          <div className="mt-4 space-y-3">
            {result.urlReputation.map((item, index) => {
              const enginesWithVerdicts = item.stats
                ? item.stats.harmless + item.stats.malicious + item.stats.suspicious + item.stats.undetected
                : 0;
              const flaggedEngines = item.stats ? item.stats.malicious + item.stats.suspicious : 0;
              return (
                <div key={`${item.domain}-${index}`} className="rounded-lg border border-line-soft bg-panel-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="truncate font-mono text-xs text-text" title={item.url}>{item.url}</p>
                    {item.permalink && (
                      <a
                        href={item.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-brand hover:underline"
                      >
                        View report <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                  {item.stats && (
                    <p className="mt-2 text-sm text-muted">
                      <strong className={item.stats.malicious > 0 ? "text-risk-high" : "text-text"}>
                        {flaggedEngines}/{enginesWithVerdicts} engines flagged
                      </strong>
                      {" · "}{item.stats.malicious} malicious
                      {" · "}{item.stats.suspicious} suspicious
                      {" · "}{item.stats.harmless} harmless
                      {" · "}{item.stats.undetected} undetected
                      {item.stats.timeout > 0 && <> · {item.stats.timeout} timed out</>}
                    </p>
                  )}
                  <p className="mt-2 text-xs leading-relaxed text-faint">{item.detail}</p>
                </div>
              );
            })}
          </div>
          {(result.urlReputationSkipped ?? 0) > 0 && (
            <p className="mt-3 text-xs text-risk-medium">
              {result.urlReputationSkipped} additional link(s) were not checked; VirusTotal checks are capped at two URLs per analysis to respect the free API quota.
            </p>
          )}
        </div>
      )}

      {result.evidence && result.evidence.length > 0 && (
        <div className="rounded-xl border border-line bg-panel p-5">
          <h3 className="text-sm font-semibold text-text">Evidence from the submitted content</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted">
            {result.evidence.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
          </ul>
        </div>
      )}

      {result.manipulationTechniques && result.manipulationTechniques.length > 0 && (
        <div className="rounded-xl border border-line bg-panel p-5">
          <h3 className="text-sm font-semibold text-text">Possible manipulation techniques</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted">
            {result.manipulationTechniques.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
          </ul>
        </div>
      )}

      {result.limitations && result.limitations.length > 0 && (
        <div className="rounded-xl border border-line bg-panel-2 p-5">
          <h3 className="text-sm font-semibold text-text">What could not be verified</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted">
            {result.limitations.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
          </ul>
        </div>
      )}

      {/* Why this was flagged */}
      <div>
        <h3 className="text-sm font-semibold text-text">Why this was flagged</h3>
        {result.detectedIndicators && result.detectedIndicators.length > 0 && (
          <div className="mt-3 rounded-lg border border-line bg-panel p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-faint">AI-detected indicators</p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted">
              {result.detectedIndicators.map((indicator, index) => <li key={`${indicator}-${index}`}>{indicator}</li>)}
            </ul>
          </div>
        )}
        {result.indicators.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No specific supporting rule indicators were detected.</p>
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
        <h3 className="text-sm font-semibold text-text">
          {result.analysisMode === "ai" ? "AI explanation" : result.analysisMode === "rule-based" ? "Rule-based explanation" : "Explanation"}
        </h3>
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
        {feedbackError && <p role="alert" className="mt-2 text-xs text-risk-high">{feedbackError}</p>}
        {feedbackGiven === null ? (
          <div className="mt-3 flex gap-3">
            <button
              onClick={() => { void giveFeedback(true); }}
              className="inline-flex items-center gap-2 rounded-md border border-line px-4 py-2 text-sm text-muted hover:border-risk-low/40 hover:text-risk-low"
            >
              <ThumbsUp size={14} /> Yes
            </button>
            <button
              onClick={() => { void giveFeedback(false); }}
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
                  onClick={() => { void submitComment(); }}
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
