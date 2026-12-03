import { useState, type ReactNode } from "react";
import { CheckSquare, Square, ThumbsUp, ThumbsDown, Globe2, ExternalLink } from "lucide-react";
import type { AnalysisResult } from "../types";
import RiskGauge from "./RiskGauge";
import RiskBadge from "./RiskBadge";
import IndicatorCard from "./IndicatorCard";
import LinkCommunityReport from "./LinkCommunityReport";
import { saveFeedback } from "../services/storage";
import { saveCloudFeedback } from "../services/cloudData";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** Plain section: heading plus content, separated from the previous one by a rule instead of a box. */
function Section({ title, children, className = "" }: { title: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`border-t border-line pt-6 ${className}`}>
      <h3 className="text-base font-semibold text-text">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="max-w-prose list-disc space-y-2 pl-5 text-base leading-relaxed text-muted marker:text-faint">
      {items.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
    </ul>
  );
}

export default function ResultsPanel({ result }: { result: AnalysisResult }) {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [feedbackGiven, setFeedbackGiven] = useState<"yes" | "no" | null>(null);
  const [comment, setComment] = useState("");
  const [commentSaved, setCommentSaved] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const totalUrlEngines = result.urlReputation?.reduce((total, item) => item.stats
    ? total + item.stats.harmless + item.stats.malicious + item.stats.suspicious + item.stats.undetected
    : total, 0) ?? 0;
  const flaggedUrlEngines = result.urlReputation?.reduce((total, item) => item.stats
    ? total + item.stats.malicious + item.stats.suspicious
    : total, 0) ?? 0;
  const canReportUrl = result.riskLevel === "HIGH"
    || result.riskLevel === "CRITICAL"
    || flaggedUrlEngines > 0
    || result.urlThreat?.status === "known_malicious";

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
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel-2 px-6 py-3 text-sm text-muted">
            <span>URL report from {new Date(result.createdAt).toLocaleString()}</span>
            <span className="rounded border border-line px-2 py-0.5 text-xs text-muted">
              {result.analysisMode === "ai" ? "AI-assisted" : "Local analysis"}
            </span>
            {result.classification && (
              <span className="rounded border border-line px-2 py-0.5 text-xs font-medium text-text">
                {result.classification}
              </span>
            )}
          </div>

          <div className="grid gap-8 p-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.9fr)]">
            <div className="flex min-w-0 items-center gap-6">
              <RiskGauge score={result.riskScore} level={result.riskLevel} size={120} />
              <div className="min-w-0">
                <p className="text-sm text-muted">Scam risk</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <RiskBadge level={result.riskLevel} />
                  <span className="text-sm text-muted">{result.category}</span>
                </div>
                <p className="mt-4 break-all font-mono text-sm leading-relaxed text-text">{result.urlFinding.url}</p>
                <p className="mt-1 break-all text-sm text-brand">{result.urlFinding.domain}</p>
              </div>
            </div>

            <dl className="divide-y divide-line-soft self-center">
              <div className="flex items-start justify-between gap-4 py-3 first:pt-0">
                <dt>
                  <span className="block text-sm font-medium text-text">VirusTotal</span>
                  <span className="block text-sm text-muted">Engines flagging it as malicious or suspicious</span>
                </dt>
                <dd className="shrink-0 text-right">
                  {totalUrlEngines > 0 ? (
                    <span className={`font-mono-num text-xl font-semibold ${flaggedUrlEngines > 0 ? "text-risk-high" : "text-risk-low"}`}>
                      {flaggedUrlEngines}<span className="text-base font-normal text-muted"> / {totalUrlEngines}</span>
                    </span>
                  ) : (
                    <span className="text-sm font-medium text-muted">No completed report</span>
                  )}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-3">
                <dt>
                  <span className="block text-sm font-medium text-text">URLhaus</span>
                  <span className="block text-sm text-muted">Independent threat lookup</span>
                </dt>
                <dd className={`shrink-0 text-right text-base font-semibold ${
                  result.urlThreat?.status === "known_malicious" ? "text-risk-critical"
                    : result.urlThreat?.status === "no_known_threat" ? "text-risk-low"
                      : "text-risk-medium"
                }`}>
                  {result.urlThreat?.status === "known_malicious" ? "Threat found"
                    : result.urlThreat?.status === "no_known_threat" ? "No known threat"
                      : result.urlThreat?.status === "not_configured" ? "Not configured"
                      : "Unavailable"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm font-medium text-text">Connection</dt>
                <dd className={`text-base font-medium ${result.urlFinding.protocol === "https" ? "text-risk-low" : "text-risk-high"}`}>
                  {result.urlFinding.protocol.toUpperCase()}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
                <dt className="text-sm font-medium text-text">Confidence</dt>
                <dd className="text-base font-medium text-text">{result.confidence}</dd>
              </div>
            </dl>
          </div>

          {result.summary && (
            <div className="border-t border-line px-6 py-5">
              <h3 className="text-base font-semibold text-text">Summary</h3>
              <p className="mt-2 max-w-prose text-base leading-relaxed text-muted">{result.summary}</p>
            </div>
          )}
          <p className="border-t border-line-soft px-6 py-3 text-sm leading-relaxed text-muted">
            Aggregated reputation is a signal, not a guarantee. A clean or unavailable result does not prove a link is safe.
          </p>
        </section>
      ) : (
        <div className="flex flex-col items-center gap-6 rounded-xl border border-line bg-panel p-6 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-6">
            <RiskGauge score={result.riskScore} level={result.riskLevel} size={140} />
            <div>
              <p className="text-sm text-muted">Scam risk score</p>
              <div className="mt-2">
                <RiskBadge level={result.riskLevel} className="text-sm" />
              </div>
              <p className="mt-2 text-base text-muted">{result.category}</p>
            </div>
          </div>
          <dl className="flex gap-8 text-center sm:text-right">
            <div>
              <dt className="text-sm text-muted">Confidence</dt>
              <dd className="mt-1 text-base font-medium text-text">{result.confidence}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Indicators</dt>
              <dd className="mt-1 text-base font-medium text-text">{result.indicators.length} found</dd>
            </div>
          </dl>
        </div>
      )}

      {result.urlFinding && (
        <LinkCommunityReport
          domain={result.urlFinding.domain}
          category={result.category}
          canReport={canReportUrl}
        />
      )}

      {result.analysisMode && !result.urlFinding && (
        <p className="text-sm text-muted">
          Analysis method:{" "}
          <span className={result.analysisMode === "ai" ? "font-semibold text-brand" : "font-semibold text-risk-medium"}>
            {result.analysisMode === "ai" ? "AI-assisted (Groq)" : "Local rule-based fallback"}
          </span>
          {result.classification && <>. Classification: <strong className="text-text">{result.classification}</strong></>}
        </p>
      )}
      {result.cloudHistorySaved === false && (
        <p role="status" className="text-sm text-risk-medium">
          The analysis succeeded, but cloud history could not be saved. You can still view it in this browser's history.
        </p>
      )}
      {result.summary && !result.urlFinding && (
        <Section title="Summary">
          <p className="max-w-prose text-base leading-relaxed text-muted">{result.summary}</p>
        </Section>
      )}

      {/* URL structural findings */}
      {result.urlFinding && (
        <Section
          title={
            <span className="flex items-center gap-2">
              <Globe2 size={16} className="text-brand" />
              URL structure analysis
            </span>
          }
        >
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            <div>
              <dt className="text-sm text-muted">Domain</dt>
              <dd className="mt-1 break-all font-mono text-sm text-text">{result.urlFinding.domain}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Protocol</dt>
              <dd className={`mt-1 font-mono text-sm ${result.urlFinding.protocol === "https" ? "text-risk-low" : "text-risk-high"}`}>
                {result.urlFinding.protocol.toUpperCase()}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Shortener</dt>
              <dd className="mt-1 font-mono text-sm text-text">{result.urlFinding.isShortener ? "Yes" : "No"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Subdomains</dt>
              <dd className="mt-1 font-mono text-sm text-text">{result.urlFinding.subdomainCount}</dd>
            </div>
          </dl>
          {result.urlFinding.issues.length > 0 && (
            <div className="mt-5">
              <BulletList items={result.urlFinding.issues} />
            </div>
          )}
        </Section>
      )}

      {result.urlThreat && (
        <Section title={`Threat intelligence from ${result.urlThreat.source}`}>
          <p className="max-w-prose text-base leading-relaxed text-muted">{result.urlThreat.detail}</p>
          {result.urlThreat.threat && <p className="mt-2 text-sm text-risk-high">Threat: {result.urlThreat.threat}</p>}
        </Section>
      )}

      {result.urlReputation && result.urlReputation.length > 0 && (
        <Section
          title={
            <span className="flex items-center gap-2">
              <Globe2 size={16} className="text-brand" />
              Link reputation (VirusTotal)
            </span>
          }
        >
          <p className="max-w-prose text-sm leading-relaxed text-muted">
            Engine detections are not a definitive safety score. VirusTotal may add queried URLs to its community dataset.
          </p>
          <div className="mt-4 divide-y divide-line-soft rounded-lg border border-line bg-panel">
            {result.urlReputation.map((item, index) => {
              const enginesWithVerdicts = item.stats
                ? item.stats.harmless + item.stats.malicious + item.stats.suspicious + item.stats.undetected
                : 0;
              const flaggedEngines = item.stats ? item.stats.malicious + item.stats.suspicious : 0;
              return (
                <div key={`${item.domain}-${index}`} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 break-all font-mono text-sm text-text" title={item.url}>{item.url}</p>
                    {item.permalink && (
                      <a
                        href={item.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className={`inline-flex items-center gap-1 rounded text-sm text-brand hover:underline ${FOCUS}`}
                      >
                        View report <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                  {item.stats && (
                    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                      <strong className={`font-semibold ${item.stats.malicious > 0 ? "text-risk-high" : "text-text"}`}>
                        {flaggedEngines}/{enginesWithVerdicts} engines flagged
                      </strong>
                      <span>{item.stats.malicious} malicious</span>
                      <span>{item.stats.suspicious} suspicious</span>
                      <span>{item.stats.harmless} harmless</span>
                      <span>{item.stats.undetected} undetected</span>
                      {item.stats.timeout > 0 && <span>{item.stats.timeout} timed out</span>}
                    </p>
                  )}
                  <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted">{item.detail}</p>
                </div>
              );
            })}
          </div>
          {(result.urlReputationSkipped ?? 0) > 0 && (
            <p className="mt-3 text-sm text-risk-medium">
              {result.urlReputationSkipped} additional link(s) were not checked; VirusTotal checks are capped at two URLs per analysis to respect the free API quota.
            </p>
          )}
        </Section>
      )}

      {result.evidence && result.evidence.length > 0 && (
        <Section title="Evidence from the submitted content">
          <BulletList items={result.evidence} />
        </Section>
      )}

      {result.manipulationTechniques && result.manipulationTechniques.length > 0 && (
        <Section title="Possible manipulation techniques">
          <BulletList items={result.manipulationTechniques} />
        </Section>
      )}

      {result.limitations && result.limitations.length > 0 && (
        <section className="rounded-xl border border-line bg-panel-2 p-5">
          <h3 className="text-base font-semibold text-text">What could not be verified</h3>
          <div className="mt-3">
            <BulletList items={result.limitations} />
          </div>
        </section>
      )}

      {/* Why this was flagged */}
      <Section title="Why this was flagged">
        {result.detectedIndicators && result.detectedIndicators.length > 0 && (
          <div className="mb-5">
            <p className="text-sm font-medium text-text">Detected by AI</p>
            <div className="mt-2">
              <BulletList items={result.detectedIndicators} />
            </div>
          </div>
        )}
        {result.indicators.length === 0 ? (
          <p className="text-base text-muted">No specific supporting rule indicators were detected.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {result.indicators.map((ind) => (
              <IndicatorCard key={ind.id} indicator={ind} />
            ))}
          </div>
        )}
      </Section>

      {/* AI Explanation */}
      <Section
        title={result.analysisMode === "ai" ? "AI explanation" : result.analysisMode === "rule-based" ? "Rule-based explanation" : "Explanation"}
      >
        <p className="max-w-prose text-base leading-relaxed text-muted">{result.explanation}</p>
      </Section>

      {/* Recommendation */}
      <section className="rounded-xl border border-brand/25 bg-brand/[0.06] p-5">
        <h3 className="text-base font-semibold text-text">Recommended action</h3>
        <p className="mt-2 max-w-prose text-base leading-relaxed text-text/90">{result.recommendation}</p>
      </section>

      {/* Safety checklist */}
      <Section title="Safety checklist">
        <div className="-mx-2 space-y-1">
          {result.checklist.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={checked.has(item)}
              onClick={() => toggle(item)}
              className={`flex w-full items-start gap-3 rounded-md p-2 text-left text-base leading-relaxed text-muted hover:bg-panel-2 ${FOCUS}`}
            >
              {checked.has(item) ? (
                <CheckSquare size={18} className="mt-1 shrink-0 text-brand" />
              ) : (
                <Square size={18} className="mt-1 shrink-0 text-muted" />
              )}
              <span className={checked.has(item) ? "text-faint line-through" : ""}>{item}</span>
            </button>
          ))}
        </div>
      </Section>

      {/* Feedback */}
      <Section title="Was this analysis helpful?">
        {feedbackError && <p role="alert" className="mb-3 text-sm text-risk-high">{feedbackError}</p>}
        {feedbackGiven === null ? (
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => { void giveFeedback(true); }}
              className={`inline-flex items-center gap-2 rounded-md border border-line px-5 py-2.5 text-sm font-medium text-muted hover:border-risk-low/40 hover:text-risk-low ${FOCUS}`}
            >
              <ThumbsUp size={15} /> Yes
            </button>
            <button
              type="button"
              onClick={() => { void giveFeedback(false); }}
              className={`inline-flex items-center gap-2 rounded-md border border-line px-5 py-2.5 text-sm font-medium text-muted hover:border-risk-critical/40 hover:text-risk-critical ${FOCUS}`}
            >
              <ThumbsDown size={15} /> No
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-base text-muted">Thanks for the feedback.</p>
            {!commentSaved && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  aria-label="Feedback comment"
                  placeholder="What could be improved? (optional)"
                  className="min-w-0 flex-1 rounded-md border border-line bg-panel-2 px-3 py-2.5 text-base text-text outline-none placeholder:text-faint focus:border-brand/50"
                />
                <button
                  type="button"
                  onClick={() => { void submitComment(); }}
                  className={`rounded-md border border-line px-5 py-2.5 text-sm font-medium text-muted hover:text-text ${FOCUS}`}
                >
                  Send
                </button>
              </div>
            )}
            {commentSaved && <p className="text-sm text-brand">Comment saved. Thank you.</p>}
          </div>
        )}
      </Section>
    </div>
  );
}