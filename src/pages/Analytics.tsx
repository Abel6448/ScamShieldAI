import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { ScanLine, ShieldAlert, Gauge, Tag } from "lucide-react";
import { getHistory } from "../services/storage";
import StatCard from "../components/StatCard";
import { riskColor } from "../components/RiskBadge";
import type { RiskLevel, ScamCategory } from "../types";

const DEMO_CATEGORY_DATA: { category: string; count: number }[] = [
  { category: "Phishing", count: 34 },
  { category: "Fake Job Offer", count: 18 },
  { category: "Payment / UPI Fraud", count: 22 },
  { category: "Impersonation", count: 9 },
  { category: "Malicious Link", count: 11 },
];

const RISK_ORDER: RiskLevel[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export default function Analytics() {
  const history = getHistory();
  const hasData = history.length > 0;

  const categoryData = useMemo(() => {
    if (!hasData) return DEMO_CATEGORY_DATA;
    const counts = new Map<ScamCategory, number>();
    for (const h of history) counts.set(h.category, (counts.get(h.category) ?? 0) + 1);
    return Array.from(counts.entries()).map(([category, count]) => ({ category, count }));
  }, [history, hasData]);

  const riskData = useMemo(() => {
    if (!hasData) {
      return [
        { level: "LOW", count: 41 },
        { level: "MEDIUM", count: 26 },
        { level: "HIGH", count: 33 },
        { level: "CRITICAL", count: 28 },
      ];
    }
    const counts = new Map<RiskLevel, number>(RISK_ORDER.map((l) => [l, 0]));
    for (const h of history) counts.set(h.riskLevel, (counts.get(h.riskLevel) ?? 0) + 1);
    return RISK_ORDER.map((level) => ({ level, count: counts.get(level) ?? 0 }));
  }, [history, hasData]);

  const stats = useMemo(() => {
    if (!hasData) {
      return { total: "94", highRisk: "61", avgScore: "58", topType: "Phishing" };
    }
    const total = history.length;
    const highRisk = history.filter((h) => h.riskLevel === "HIGH" || h.riskLevel === "CRITICAL").length;
    const avgScore = Math.round(history.reduce((s, h) => s + h.riskScore, 0) / total);
    const topType = categoryData.slice().sort((a, b) => b.count - a.count)[0]?.category ?? "—";
    return { total: String(total), highRisk: String(highRisk), avgScore: String(avgScore), topType };
  }, [history, hasData, categoryData]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 lg:px-14">
      <h1 className="text-2xl font-semibold text-text">Analytics</h1>
      <p className="mt-2 text-sm text-muted">
        {hasData ? "Insights from your scan history." : "Sample analytics shown — run scans to see your own data."}
      </p>
      {!hasData && (
        <span className="mt-3 inline-block rounded border border-line-soft px-2 py-0.5 font-mono text-[10px] text-faint">
          DEMO DATA
        </span>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Scans" value={stats.total} icon={ScanLine} />
        <StatCard label="High-Risk Scans" value={stats.highRisk} icon={ShieldAlert} accent="text-risk-high" />
        <StatCard label="Average Risk Score" value={stats.avgScore} icon={Gauge} />
        <StatCard label="Most Common Type" value={stats.topType} icon={Tag} accent="text-brand" />
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-panel p-5">
          <h3 className="text-sm font-semibold text-text">Scans by category</h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} layout="vertical" margin={{ left: 8, right: 12 }}>
                <CartesianGrid stroke="var(--color-line)" horizontal={false} />
                <XAxis type="number" stroke="var(--color-faint)" fontSize={11} allowDecimals={false} />
                <YAxis
                  dataKey="category"
                  type="category"
                  stroke="var(--color-faint)"
                  fontSize={11}
                  width={110}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{ background: "var(--color-panel-2)", border: "1px solid var(--color-line)", borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: "var(--color-text)" }}
                />
                <Bar dataKey="count" fill="var(--color-brand)" radius={[0, 4, 4, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-panel p-5">
          <h3 className="text-sm font-semibold text-text">Scans by risk level</h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskData} margin={{ left: -8, right: 8 }}>
                <CartesianGrid stroke="var(--color-line)" vertical={false} />
                <XAxis dataKey="level" stroke="var(--color-faint)" fontSize={11} />
                <YAxis stroke="var(--color-faint)" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: "var(--color-panel-2)", border: "1px solid var(--color-line)", borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: "var(--color-text)" }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} barSize={40}>
                  {riskData.map((entry) => (
                    <Cell key={entry.level} fill={riskColor(entry.level as RiskLevel)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
