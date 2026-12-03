import { useState } from "react";
import { ClipboardPaste, Loader2, Sparkles } from "lucide-react";
import type { AnalysisResult, InputType } from "../types";
import { runAnalysis } from "../services/analysisEngine";
import { AnalysisApiError, analyzeWithAi } from "../services/analysisApi";
import { saveToHistory } from "../services/storage";
import ResultsPanel from "../components/ResultsPanel";
import Disclaimer from "../components/Disclaimer";
import { supabase } from "../services/supabase";

const MAX_LEN = 6000;

function getInputType(content: string): InputType {
  const candidate = content.trim().replace(/[.,!?;:)\]}]+$/g, "");
  if (!candidate || /\s/.test(candidate)) return "message";
  try {
    const url = new URL(/^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".")
      ? "url"
      : "message";
  } catch {
    return "message";
  }
}

export default function Analyzer() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canUseLocalFallback, setCanUseLocalFallback] = useState(false);

  async function handleAnalyze() {
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      setError("Please paste some content before analyzing.");
      return;
    }
    setError(null);
    setLoading(true);
    setResult(null);
    const inputType = getInputType(trimmed);
    try {
      const analysis = await analyzeWithAi(trimmed, inputType);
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
    const analysis = runAnalysis(text.trim(), getInputType(text));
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
      <h1 className="text-2xl font-semibold text-text">Check anything suspicious</h1>
      <p className="mt-2 text-sm text-muted">
        Paste a message, email, offer, payment request, or link. We’ll identify the content and analyze it for you.
      </p>
      <p className="mt-3 rounded-md border border-line-soft bg-panel-2 px-3 py-2 text-xs leading-relaxed text-faint">
        AI analysis sends submitted content to the configured backend and Groq. Use the local rule-based option if you
        prefer not to send content to the AI service. Signed-in scans save a short preview and report to your private
        cloud history; exact evidence excerpts and matched input text are omitted from cloud records. If configured,
        links in submitted content are checked through VirusTotal's public API and may be added to its community dataset.
        Do not include private links. Direct URL checks also use URLhaus when configured. VirusTotal engine detections
        do not guarantee that a URL is safe.
      </p>

      {/* Input area */}
      <div className="mt-6 rounded-xl border border-line bg-panel p-4 sm:p-5">
        <label htmlFor="suspicious-content" className="mb-3 flex items-center gap-2 text-sm font-medium text-text">
          <ClipboardPaste size={16} className="text-brand" />
          Paste the content here
        </label>
        <textarea
          id="suspicious-content"
          value={text}
          onChange={(e) => {
            setText(e.target.value.slice(0, MAX_LEN));
            setResult(null);
            setError(null);
            setCanUseLocalFallback(false);
          }}
          placeholder="Paste any suspicious message, email, job offer, payment request, or website link…"
          rows={7}
          className="w-full resize-y rounded-lg border border-line bg-panel-2 px-4 py-3 text-sm leading-relaxed text-text outline-none placeholder:text-faint focus:border-brand/50"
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
