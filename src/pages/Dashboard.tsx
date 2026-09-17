import { Link } from "react-router-dom";
import { useMemo } from "react";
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
import { getHistory } from "../services/storage";
import StatCard from "../components/StatCard";
import RiskBadge from "../components/RiskBadge";

const HOW_IT_WORKS = [
  { title: "Paste", desc: "Drop in a suspicious message, email, job offer, payment request, or link.", icon: ClipboardPaste },
  { title: "Analyze", desc: "The engine extracts scam indicators and runs a weighted risk score.", icon: ScanText },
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
  const history = getHistory();
  const hasData = history.length > 0;

  const stats = useMemo(() => {
    if (!hasData) {
      return { scanned: "128", threats: "94", categories: "6", protection: "92%" };
    }
    const threats = history.filter((h) => h.riskLevel === "HIGH" || h.riskLevel === "CRITICAL").length;
    const categories = new Set(history.map((h) => h.category)).size;
    const avgSafe = Math.round(
      (history.filter((h) => h.riskLevel === "LOW").length / history.length) * 100
    );
    return {
      scanned: String(history.length),
      threats: String(threats),
      categories: String(categories),
      protection: `${avgSafe}%`,
    };
  }, [history, hasData]);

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
              <span className="ml-2 font-mono text-[11px] text-faint">analyzer.log</span>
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
          <StatCard label="Messages Analyzed" value={stats.scanned} icon={ScanText} />
          <StatCard label="Threats Detected" value={stats.threats} icon={ShieldCheck} accent="text-risk-high" />
          <StatCard label="Scam Categories" value={stats.categories} icon={Link2} />
          <StatCard label="Protection Score" value={stats.protection} icon={BrainCircuit} accent="text-risk-low" />
        </div>
        {!hasData && <p className="mx-auto mt-3 max-w-6xl font-mono text-[11px] text-faint">Sample data shown — run your first scan to see your own numbers.</p>}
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
