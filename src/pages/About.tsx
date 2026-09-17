import { useMemo } from "react";
import { getFeedback } from "../services/storage";
import Disclaimer from "../components/Disclaimer";

const PIPELINE = [
  "User Input",
  "Input Preprocessing",
  "Feature Extraction",
  "Scam Indicator Detection",
  "Risk Scoring Engine",
  "AI Explanation Layer",
  "Risk Classification",
  "Recommended Action",
  "User Result",
];

export default function About() {
  const feedback = getFeedback();

  const feedbackStats = useMemo(() => {
    if (feedback.length === 0) return null;
    const helpful = feedback.filter((f) => f.helpful).length;
    const comments = feedback.filter((f) => f.comment).map((f) => f.comment as string);
    return {
      total: feedback.length,
      helpfulPct: Math.round((helpful / feedback.length) * 100),
      notHelpfulPct: Math.round(((feedback.length - helpful) / feedback.length) * 100),
      comments,
    };
  }, [feedback]);

  return (
    <div className="mx-auto max-w-3xl px-6 py-10 lg:px-14">
      <h1 className="text-2xl font-semibold text-text">About ScamShield AI</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        ScamShield AI is a university Design Thinking (CIA III) prototype that analyzes suspicious messages, emails,
        job offers, payment requests, and website links for common scam and social-engineering indicators, and
        explains the reasoning behind every score.
      </p>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-text">Architecture</h2>
        <div className="mt-4 rounded-xl border border-line bg-panel p-5">
          <div className="flex flex-col items-center gap-1.5">
            {PIPELINE.map((step, i) => (
              <div key={step} className="flex w-full flex-col items-center">
                <div className="w-full max-w-xs rounded-md border border-line-soft bg-panel-2 px-3 py-2 text-center font-mono text-xs text-text">
                  {step}
                </div>
                {i < PIPELINE.length - 1 && <div className="my-1 h-3 w-px bg-line" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-text">AI integration</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          By default, ScamShield AI runs entirely on a local, deterministic{" "}
          <code className="rounded bg-panel-2 px-1.5 py-0.5 font-mono text-xs text-text">LocalAnalysisProvider</code>{" "}
          — no API key or network access is required. The codebase includes an{" "}
          <code className="rounded bg-panel-2 px-1.5 py-0.5 font-mono text-xs text-text">AIProvider</code> abstraction
          so an optional server-backed LLM provider can be plugged in later without changing the UI.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-text">Tech stack</h2>
        <ul className="mt-3 grid grid-cols-2 gap-2 text-sm text-muted sm:grid-cols-3">
          {["React", "TypeScript", "Vite", "Tailwind CSS", "Lucide React", "Recharts", "React Router", "localStorage"].map(
            (t) => (
              <li key={t} className="rounded-md border border-line bg-panel px-3 py-2 text-center font-mono text-xs">
                {t}
              </li>
            )
          )}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-text">Feedback summary</h2>
        {feedbackStats ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-panel p-4">
              <p className="text-xs uppercase tracking-wide text-faint">Total responses</p>
              <p className="mt-1 font-mono-num text-xl font-semibold text-text">{feedbackStats.total}</p>
            </div>
            <div className="rounded-xl border border-line bg-panel p-4">
              <p className="text-xs uppercase tracking-wide text-faint">Helpful</p>
              <p className="mt-1 font-mono-num text-xl font-semibold text-risk-low">{feedbackStats.helpfulPct}%</p>
            </div>
            <div className="rounded-xl border border-line bg-panel p-4">
              <p className="text-xs uppercase tracking-wide text-faint">Not helpful</p>
              <p className="mt-1 font-mono-num text-xl font-semibold text-risk-high">{feedbackStats.notHelpfulPct}%</p>
            </div>
            {feedbackStats.comments.length > 0 && (
              <div className="sm:col-span-3">
                <p className="text-xs uppercase tracking-wide text-faint">Comments</p>
                <div className="mt-2 space-y-2">
                  {feedbackStats.comments.map((c, i) => (
                    <p key={i} className="rounded-md border border-line bg-panel-2 px-3 py-2 text-sm text-muted">
                      "{c}"
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">
            No feedback submitted yet. Feedback given after each analysis on the Analyze page will appear here.
          </p>
        )}
      </section>

      <Disclaimer className="mt-10" />
    </div>
  );
}
