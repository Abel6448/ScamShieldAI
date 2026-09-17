import { useState } from "react";
import { MessageSquare, Mail, Briefcase, Wallet, Link2, Loader2, Sparkles } from "lucide-react";
import type { AnalysisResult, InputType } from "../types";
import { runAnalysis } from "../services/analysisEngine";
import { saveToHistory } from "../services/storage";
import { SAMPLE_EXAMPLES, URL_EXAMPLE } from "../data/sampleExamples";
import ResultsPanel from "../components/ResultsPanel";
import Disclaimer from "../components/Disclaimer";

const TABS: { id: InputType; label: string; icon: typeof MessageSquare }[] = [
  { id: "message", label: "Message", icon: MessageSquare },
  { id: "email", label: "Email", icon: Mail },
  { id: "job", label: "Job Offer", icon: Briefcase },
  { id: "payment", label: "Payment Request", icon: Wallet },
  { id: "url", label: "Website URL", icon: Link2 },
];

const PLACEHOLDERS: Record<InputType, string> = {
  message: "Paste the suspicious message here...",
  email: "Paste the suspicious email content here...",
  job: "Paste the job offer details here...",
  payment: "Paste the payment / UPI request here...",
  url: "Paste the suspicious website URL here...",
};

const MAX_LEN = 6000;

export default function Analyzer() {
  const [tab, setTab] = useState<InputType>("message");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleTabChange(next: InputType) {
    setTab(next);
    setResult(null);
    setError(null);
  }

  function loadExample(content: string, type: InputType) {
    setTab(type);
    setText(content);
    setResult(null);
    setError(null);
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
    // Small deliberate delay so the analyzing state is visible and legible.
    await new Promise((r) => setTimeout(r, 550));
    const analysis = runAnalysis(trimmed, tab);
    setResult(analysis);
    saveToHistory(analysis);
    setLoading(false);
  }

  function handleClear() {
    setText("");
    setResult(null);
    setError(null);
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10 lg:px-14">
      <h1 className="text-2xl font-semibold text-text">Analyze suspicious content</h1>
      <p className="mt-2 text-sm text-muted">
        Choose the type of content you received, paste it in, and get a full risk breakdown.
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
        </div>

        {/* Quick examples */}
        <div className="mt-5 flex flex-wrap gap-2">
          {SAMPLE_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              onClick={() => loadExample(ex.content, ex.inputType)}
              className="rounded-full border border-line-soft px-3 py-1.5 font-mono text-[11px] text-faint hover:border-brand/30 hover:text-brand"
            >
              {ex.label}
            </button>
          ))}
          <button
            onClick={() => loadExample(URL_EXAMPLE, "url")}
            className="rounded-full border border-line-soft px-3 py-1.5 font-mono text-[11px] text-faint hover:border-brand/30 hover:text-brand"
          >
            Try a suspicious URL example
          </button>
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
