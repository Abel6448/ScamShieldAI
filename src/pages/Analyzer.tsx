import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ClipboardPaste, ImagePlus, Loader2, ScanText, Sparkles, X } from "lucide-react";
import type { AnalysisResult, InputType } from "../types";
import { runAnalysis } from "../services/analysisEngine";
import { AnalysisApiError, analyzeWithAi } from "../services/analysisApi";
import { saveToHistory } from "../services/storage";
import ResultsPanel from "../components/ResultsPanel";
import Disclaimer from "../components/Disclaimer";
import { supabase } from "../services/supabase";
import {
  extractTextFromScreenshot,
  getScreenshotFileError,
  validateScreenshotFile,
  type OcrProgress,
} from "../services/screenshotOcr";

const MAX_LEN = 6000;
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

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
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrProgress | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const ocrController = useRef<AbortController | null>(null);

  useEffect(() => () => {
    ocrController.current?.abort();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function handleAnalyze() {
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      setError("Paste text or extract text from a screenshot before analyzing.");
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
    } finally {
      setLoading(false);
    }
  }

  function handleLocalFallback() {
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Paste text or extract text from a screenshot before analyzing.");
      return;
    }
    const analysis = runAnalysis(trimmed, getInputType(trimmed));
    analysis.analysisMode = "rule-based";
    analysis.provider = "Local deterministic rules";
    setResult(analysis);
    setError(null);
    saveToHistory(analysis);
  }

  async function handleScreenshotChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    ocrController.current?.abort();
    setScreenshot(null);
    setPreviewUrl(null);
    setText("");
    setResult(null);
    setError(null);
    setOcrError(null);
    setOcrNotice(null);
    setOcrProgress(null);

    const fileError = getScreenshotFileError(file);
    if (fileError) {
      setOcrError(fileError);
      return;
    }

    try {
      await validateScreenshotFile(file);
      setScreenshot(file);
      setPreviewUrl(URL.createObjectURL(file));
    } catch (validationError) {
      setOcrError(validationError instanceof Error
        ? validationError.message
        : "The selected image could not be validated.");
    }
  }

  async function handleExtractText() {
    if (!screenshot || ocrLoading) return;
    const controller = new AbortController();
    ocrController.current = controller;
    setOcrLoading(true);
    setOcrError(null);
    setOcrNotice(null);
    setOcrProgress({ status: "Starting local OCR", progress: 0 });
    try {
      const extracted = await extractTextFromScreenshot(screenshot, setOcrProgress, controller.signal);
      if (controller.signal.aborted) return;
      if (!extracted) {
        setOcrError("No readable text was found. Try a clearer image or enter the text manually.");
        return;
      }
      setText(extracted.slice(0, MAX_LEN));
      setResult(null);
      if (extracted.length > MAX_LEN) {
        setOcrNotice(`OCR found more than ${MAX_LEN} characters; only the first ${MAX_LEN} are available to analyze.`);
      }
    } catch (ocrFailure) {
      if (!controller.signal.aborted) {
        setOcrError(ocrFailure instanceof Error
          ? "Local OCR could not read this image. Try a clearer screenshot or type the text manually."
          : "Local OCR could not read this image. Try a clearer screenshot or type the text manually.");
      }
    } finally {
      if (ocrController.current === controller) {
        ocrController.current = null;
        setOcrLoading(false);
        setOcrProgress(null);
      }
    }
  }

  function removeScreenshot() {
    ocrController.current?.abort();
    ocrController.current = null;
    setOcrLoading(false);
    setOcrProgress(null);
    setScreenshot(null);
    setPreviewUrl(null);
    setOcrError(null);
    setOcrNotice(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  function handleClear() {
    setText("");
    setResult(null);
    setError(null);
    removeScreenshot();
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10 lg:px-14">
      <h1 className="text-2xl font-semibold text-text">Check anything suspicious</h1>
      <p className="mt-2 text-sm text-muted">
        Paste content or add a screenshot of a message, email, offer, payment request, or link. Review extracted text before analysis.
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
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-medium text-text">
              <ClipboardPaste size={16} className="text-brand" />
              Paste text or add a screenshot
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              PNG, JPG, and WEBP up to 10 MB. Text is extracted locally in your browser; the image itself is not uploaded or saved.
            </p>
          </div>
          <label className="relative inline-flex cursor-pointer items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-medium text-text hover:border-brand/50">
            <ImagePlus size={15} className="text-brand" />
            <span>{screenshot ? "Replace screenshot" : "Choose screenshot"}</span>
            <input
              ref={fileInput}
              id="suspicious-screenshot"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              onChange={(event) => { void handleScreenshotChange(event); }}
            />
          </label>
        </div>

        {screenshot && previewUrl && (
          <div className="mt-4 flex flex-col gap-3 rounded-lg border border-line-soft bg-panel-2 p-3 sm:flex-row sm:items-start">
            <img
              src={previewUrl}
              alt="Preview of the selected suspicious-content screenshot"
              className="max-h-64 w-full rounded-md object-contain sm:w-56"
            />
            <div className="min-w-0 flex-1">
              <p className="break-all text-sm font-medium text-text">{screenshot.name}</p>
              <p className="mt-1 text-xs text-faint">{(screenshot.size / (1024 * 1024)).toFixed(1)} MB · Processed on this device</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => { void handleExtractText(); }}
                  disabled={ocrLoading}
                  className={`inline-flex items-center gap-2 rounded-md bg-brand px-3 py-2 text-sm font-semibold text-brand-ink disabled:cursor-wait disabled:opacity-60 ${FOCUS}`}
                >
                  {ocrLoading ? <Loader2 size={14} className="animate-spin" /> : <ScanText size={14} />}
                  {ocrLoading ? "Extracting…" : "Extract text locally"}
                </button>
                <button
                  type="button"
                  onClick={removeScreenshot}
                  className={`inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm text-muted hover:text-text ${FOCUS}`}
                >
                  <X size={14} /> Remove
                </button>
              </div>
              {ocrLoading && (
                <div className="mt-3" aria-live="polite">
                  <p className="text-xs text-muted">{ocrProgress?.status ?? "Preparing OCR"}…</p>
                  <div
                    className="mt-1 h-1.5 overflow-hidden rounded bg-line"
                    role="progressbar"
                    aria-label="Screenshot text extraction progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round((ocrProgress?.progress ?? 0) * 100)}
                  >
                    <div className="h-full bg-brand transition-[width]" style={{ width: `${Math.round((ocrProgress?.progress ?? 0) * 100)}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        {ocrError && <p role="alert" className="mt-3 text-sm text-risk-high">{ocrError}</p>}
        {ocrNotice && <p role="status" className="mt-3 text-sm text-risk-medium">{ocrNotice}</p>}
        {screenshot && (
          <p className="mt-3 text-xs leading-relaxed text-faint">
            The free English OCR engine and language data are downloaded from public CDNs; your image stays in this browser.
            If you choose AI analysis below, the extracted text is sent to the configured Worker and Groq. Choose local
            rule-based analysis instead if you do not want that text sent to AI.
          </p>
        )}

        <label htmlFor="suspicious-content" className="mb-3 mt-5 flex items-center gap-2 text-sm font-medium text-text">
          <ClipboardPaste size={16} className="text-brand" />
          {screenshot && text ? "Review or edit the extracted text" : "Content to analyze"}
        </label>
        <textarea
          id="suspicious-content"
          value={text}
          onChange={(e) => {
            setText(e.target.value.slice(0, MAX_LEN));
            setResult(null);
            setError(null);
          }}
          placeholder="Paste any suspicious message, email, job offer, payment request, or website link…"
          rows={7}
          maxLength={MAX_LEN}
          className="w-full resize-y rounded-lg border border-line bg-panel-2 px-4 py-3 text-sm leading-relaxed text-text outline-none placeholder:text-faint focus:border-brand/50"
        />
        <div className="mt-1.5 flex items-center justify-between">
          <span className="font-mono text-[11px] text-faint">
            {text.length} / {MAX_LEN} characters
          </span>
          {error && <span role="alert" className="text-xs text-risk-high">{error}</span>}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={loading || ocrLoading}
            className={`inline-flex items-center gap-2 rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink disabled:opacity-60 ${FOCUS}`}
          >
              {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Analyzing…
                </>
            ) : (
              <>
                  <Sparkles size={15} /> Analyze with AI
              </>
            )}
          </button>
          <button
              type="button"
              onClick={handleLocalFallback}
              disabled={loading || ocrLoading}
              className={`rounded-md border border-line px-5 py-2.5 text-sm text-muted hover:text-text disabled:opacity-60 ${FOCUS}`}
          >
              Analyze locally
          </button>
          <button
            type="button"
            onClick={handleClear}
            className={`rounded-md border border-line px-5 py-2.5 text-sm text-muted hover:text-text ${FOCUS}`}
          >
            Clear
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
