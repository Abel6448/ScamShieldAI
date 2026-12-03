import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ScanText,
  BrainCircuit,
  Eye,
  ShieldCheck,
  Fish,
  Briefcase,
  Wallet,
  UserX,
  Link2,
  ClipboardPaste,
} from "lucide-react";
import { useHistoryData } from "../hooks/useHistoryData";
import StatCard from "../components/StatCard";
import RiskBadge from "../components/RiskBadge";
import { getCommunityReports, reportStatusLabel, type CommunityReport } from "../services/cloudData";

const HOW_IT_WORKS = [
  { title: "Add content", desc: "Paste suspicious text or upload a screenshot of a message, offer, payment request, or link.", icon: ClipboardPaste },
  { title: "Analyze", desc: "AI interprets the content, supported by transparent local scam indicators.", icon: ScanText },
  { title: "Understand", desc: "See exactly which patterns were flagged, and why they matter.", icon: BrainCircuit },
  { title: "Stay Safe", desc: "Follow a clear, specific recommendation before you act on it.", icon: Eye },
];

const THREATS = [
  { label: "Phishing", icon: Fish },
  { label: "Fake Jobs", icon: Briefcase },
  { label: "Payment Scams", icon: Wallet },
  { label: "Impersonation", icon: UserX },
  { label: "Malicious Links", icon: Link2 },
];

const DEMO_SCAN_LINES = [
  { text: "Congratulations! You've won ₹50,000.", flag: false },
  { text: "Click here immediately to claim.", flag: true },
  { text: "Send your OTP to verify your account.", flag: true },
];

export default function Dashboard() {
  const { history, loading, error } = useHistoryData();
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [reportError, setReportError] = useState<string | null>(null);
  const hasData = history.length > 0;

  useEffect(() => {
    let active = true;
    getCommunityReports()
      .then((items) => { if (active) setReports(items.slice(0, 3)); })
      .catch((loadError: unknown) => {
        if (active) setReportError(loadError instanceof Error ? loadError.message : "Community reports are unavailable.");
      });
    return () => { active = false; };
  }, []);

  const stats = useMemo(() => {
    if (!hasData) {
      return { scanned: "0", threats: "0", highRisk: "0", categories: "0" };
    }
    const threats = history.filter((h) =>
      h.classification === "SCAM"
      || (!h.classification && (h.riskLevel === "HIGH" || h.riskLevel === "CRITICAL"))
    ).length;
    const highRisk = history.filter((h) => h.riskLevel === "HIGH" || h.riskLevel === "CRITICAL").length;
    const categories = new Set(history.map((h) => h.category)).size;
    return {
      scanned: String(history.length),
      threats: String(threats),
      highRisk: String(highRisk),
      categories: String(categories),
    };
  }, [history, hasData]);

  const riskCounts = ["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((level) => ({
    level,
    count: history.filter((item) => item.riskLevel === level).length,
  }));
  const maxRiskCount = Math.max(1, ...riskCounts.map((item) => item.count));

  return (
    <div>
      {/* Hero */}
      <section className="grid-scan-bg relative overflow-hidden border-b border-line px-6 py-16 lg:px-14 lg:py-24">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1 font-mono text-[11px] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" />
              Prototype · Design Thinking CIA III
            </span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-text lg:text-5xl">
              Don't get scammed.
              <br />
              Know before you act.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-muted">
              ScamShield AI analyzes suspicious messages, job offers, payment requests, emails, and links to identify
              potential scam indicators — and explains exactly why.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/analyze"
                className="inline-flex items-center gap-2 rounded-md bg-brand px-5 py-3 text-sm font-semibold text-brand-ink transition-transform hover:scale-[1.02]"
              >
                Analyze Something
                <ArrowRight size={15} />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-md border border-line px-5 py-3 text-sm font-medium text-muted hover:text-text"
              >
                How It Works
              </a>
            </div>
          </div>

          {/* Live-scan visual panel */}
          <div className="relative overflow-hidden rounded-xl border border-line bg-panel shadow-[0_0_0_1px_rgba(255,255,255,0.02)]">
            <div className="absolute inset-x-0 top-0 h-px w-full overflow-hidden">
              <div className="animate-scanline h-24 w-full bg-gradient-to-b from-brand/25 to-transparent" />
            </div>
            <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-risk-critical/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-risk-medium/70" />
              <span className="h-2.5 w-2.5 rounded-full bg-risk-low/70" />
              <span className="ml-2 font-mono text-[11px] text-faint">analyzer.log · EXAMPLE</span>
            </div>
            <div className="space-y-3 p-5 font-mono text-[13px]">
              {DEMO_SCAN_LINES.map((line, i) => (
                <p key={i} className={line.flag ? "text-risk-high" : "text-muted"}>
                  <span className="text-faint">$ </span>
                  {line.text}
                  {line.flag && <span className="ml-2 text-[10px] text-risk-critical">[FLAGGED]</span>}
                </p>
              ))}
              <p className="text-muted">
                <span className="text-faint">$ </span>
                <span className="animate-caret text-brand">▍</span>
              </p>
              <div className="mt-4 flex items-center justify-between rounded-md border border-line-soft bg-panel-2 px-3 py-2.5">
                <span className="text-xs text-muted">Risk Score</span>
                <span className="font-mono-num text-lg font-semibold text-risk-critical">96</span>
              </div>
              <RiskBadge level="CRITICAL" />
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="px-6 py-12 lg:px-14">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Total Scans" value={stats.scanned} icon={ScanText} />
          <StatCard label="AI Scam Classifications" value={stats.threats} icon={ShieldCheck} accent="text-risk-high" />
          <StatCard label="High-Risk Scans" value={stats.highRisk} icon={BrainCircuit} accent="text-risk-high" />
          <StatCard label="Categories Seen" value={stats.categories} icon={Link2} />
        </div>
        {loading && <p className="mx-auto mt-3 max-w-6xl text-xs text-muted">Loading your scan history…</p>}
        {error && <p role="alert" className="mx-auto mt-3 max-w-6xl text-xs text-risk-high">{error}</p>}
        {!hasData && !loading && <p className="mx-auto mt-3 max-w-6xl font-mono text-[11px] text-faint">Your scan statistics will appear here after you analyze content.</p>}
      </section>

      <section className="border-t border-line px-6 py-10 lg:px-14">
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-lg font-semibold text-text">Risk distribution</h2>
            <div className="mt-4 space-y-3">
              {riskCounts.map(({ level, count }) => (
                <div key={level} className="flex items-center gap-3 text-xs">
                  <span className="w-16 text-muted">{level}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded bg-panel-2">
                    <div className="h-full bg-brand" style={{ width: `${(count / maxRiskCount) * 100}%` }} />
                  </div>
                  <span className="w-6 text-right font-mono text-faint">{count}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-text">Recent scans</h2>
              <Link to="/history" className="text-xs text-brand hover:underline">View history</Link>
            </div>
            {history.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No scans yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {history.slice(0, 5).map((scan) => (
                  <div key={scan.id} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-panel px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-text">{scan.inputPreview}</p>
                      <p className="text-[11px] text-faint">{scan.category} · {new Date(scan.createdAt).toLocaleDateString()}</p>
                    </div>
                    <RiskBadge level={scan.riskLevel} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-line px-6 py-10 lg:px-14">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-text">Latest community reports</h2>
            <Link to="/reports" className="text-xs text-brand hover:underline">Browse reports</Link>
          </div>
          {reportError ? (
            <p className="mt-3 text-sm text-muted">{reportError}</p>
          ) : reports.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No community reports are available yet.</p>
          ) : (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {reports.map((report) => (
                <article key={report.id} className="rounded-lg border border-line bg-panel p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="break-all text-sm font-medium text-text">{report.indicator}</h3>
                    <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] uppercase ${
                      report.verification_status === "confirmed"
                        ? "border-risk-low/30 bg-risk-low/10 text-risk-low"
                        : "border-risk-medium/30 bg-risk-medium/10 text-risk-medium"
                    }`}>
                      {reportStatusLabel(report.verification_status)}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-muted">{report.description}</p>
                  <p className="mt-3 text-[10px] text-faint">{report.category} · {new Date(report.reported_at).toLocaleDateString()}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-t border-line px-6 py-14 lg:px-14">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-xl font-semibold text-text">How it works</h2>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((step, i) => (
              <div key={step.title} className="relative rounded-xl border border-line bg-panel p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-md border border-line-soft bg-panel-2">
                  <step.icon size={16} className="text-brand" />
                </div>
                <p className="mt-4 font-mono text-[11px] text-faint">Step {i + 1}</p>
                <h3 className="mt-1 text-sm font-semibold text-text">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported threats */}
      <section className="border-t border-line px-6 py-14 lg:px-14">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-xl font-semibold text-text">Supported threats</h2>
          <div className="mt-7 flex flex-wrap gap-3">
            {THREATS.map((t) => (
              <div
                key={t.label}
                className="flex items-center gap-2.5 rounded-lg border border-line bg-panel px-4 py-3 text-sm text-muted"
              >
                <t.icon size={15} className="text-brand" />
                {t.label}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
