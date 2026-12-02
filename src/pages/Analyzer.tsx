import { useState } from "react";
import { MessageSquare, Mail, Briefcase, Wallet, Link2, Loader2, Sparkles, FileText } from "lucide-react";
import type { AnalysisResult, InputType } from "../types";
import { runAnalysis } from "../services/analysisEngine";
import { AnalysisApiError, analyzeWithAi } from "../services/analysisApi";
import { saveToHistory } from "../services/storage";
import ResultsPanel from "../components/ResultsPanel";
import Disclaimer from "../components/Disclaimer";
import { supabase } from "../services/supabase";

const TABS: { id: InputType; label: string; icon: typeof MessageSquare }[] = [
  { id: "message", label: "Message", icon: MessageSquare },
  { id: "email", label: "Email", icon: Mail },
  { id: "job", label: "Job Offer", icon: Briefcase },
  { id: "payment", label: "Payment Request", icon: Wallet },
  { id: "url", label: "Website URL", icon: Link2 },
  { id: "other", label: "Other", icon: FileText },
];

const PLACEHOLDERS: Record<InputType, string> = {
  message: "Paste the suspicious message here...",
  email: "Paste the suspicious email content here...",
  job: "Paste the job offer details here...",
  payment: "Paste the payment / UPI request here...",
  url: "Paste the suspicious website URL here...",
  other: "Paste other suspicious content here...",
};

const MAX_LEN = 6000;

export default function Analyzer() {
  const [tab, setTab] = useState<InputType>("message");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canUseLocalFallback, setCanUseLocalFallback] = useState(false);

  function handleTabChange(next: InputType) {
    setTab(next);
    setResult(null);
    setError(null);
    setCanUseLocalFallback(false);
  }

  async function handleAnalyze() {
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      setError("Please paste some content before analyzing.");
      return;
    }
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const analysis = await analyzeWithAi(trimmed, tab);
      setResult(analysis);
      const { data } = await supabase?.auth.getSession() ?? { data: { session: null } };
      if (data.session) analysis.fullInput = "";
      saveToHistory(analysis);
    } catch (analysisError) {
      const message = analysisError instanceof AnalysisApiError
        ? analysisError.message
        : "AI analysis failed. You can try the separately labelled local rule-based analysis.";
      setError(message);
      setCanUseLocalFallback(true);
    } finally {
      setLoading(false);
    }
  }

  function handleLocalFallback() {
    const analysis = runAnalysis(text.trim(), tab);
    analysis.analysisMode = "rule-based";
    analysis.provider = "Local deterministic rules";
    setResult(analysis);
    setError(null);
    setCanUseLocalFallback(false);
    saveToHistory(analysis);
  }

  function handleClear() {
    setText("");
    setResult(null);
    setError(null);
    setCanUseLocalFallback(false);
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10 lg:px-14">
      <h1 className="text-2xl font-semibold text-text">Analyze suspicious content</h1>
      <p className="mt-2 text-sm text-muted">
        Choose the type of content you received, paste it in, and get a full risk breakdown.
      </p>
      <p className="mt-3 rounded-md border border-line-soft bg-panel-2 px-3 py-2 text-xs leading-relaxed text-faint">
        AI analysis sends submitted content to the configured backend and Groq. Use the local rule-based option if you
        prefer not to send content to the AI service. Signed-in scans save a short preview and report to your private
        cloud history; exact evidence excerpts and matched input text are omitted from cloud records. If configured,
        links in submitted content are checked through VirusTotal's public API and may be added to its community dataset.
        Do not include private links. Direct URL checks also use URLhaus when configured. VirusTotal engine detections
        do not guarantee that a URL is safe.
      </p>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-line pb-4">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => handleTabChange(t.id)}
            className={`flex items-center gap-2 rounded-md px-3.5 py-2 text-sm transition-colors ${
              tab === t.id ? "bg-brand/10 text-brand" : "text-muted hover:bg-panel-2 hover:text-text"
            }`}
          >
            <t.icon size={14} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Input area */}
      <div className="mt-6">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MAX_LEN))}
          placeholder={PLACEHOLDERS[tab]}
          rows={tab === "url" ? 2 : 7}
          className="w-full resize-none rounded-lg border border-line bg-panel px-4 py-3 text-sm leading-relaxed text-text outline-none placeholder:text-faint focus:border-brand/50"
        />
        <div className="mt-1.5 flex items-center justify-between">
          <span className="font-mono text-[11px] text-faint">
            {text.length} / {MAX_LEN} characters
          </span>
          {error && <span className="text-xs text-risk-high">{error}</span>}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            onClick={handleAnalyze}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Analyzing…
              </>
            ) : (
              <>
                <Sparkles size={15} /> Analyze
              </>
            )}
          </button>
          <button
            onClick={handleClear}
            className="rounded-md border border-line px-5 py-2.5 text-sm text-muted hover:text-text"
          >
            Clear
          </button>
          {canUseLocalFallback && (
            <button
              onClick={handleLocalFallback}
              className="rounded-md border border-line px-5 py-2.5 text-sm text-muted hover:text-text"
            >
              Use local rule-based analysis instead
            </button>
          )}
        </div>

      </div>

      {/* Results */}
      {result && (
        <div className="mt-10">
          <ResultsPanel result={result} />
        </div>
      )}

      <Disclaimer className="mt-10" />
    </div>
  );
}
