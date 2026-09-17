import type { RiskLevel } from "../types";

const STYLES: Record<RiskLevel, string> = {
  LOW: "bg-risk-low/15 text-risk-low border-risk-low/30",
  MEDIUM: "bg-risk-medium/15 text-risk-medium border-risk-medium/30",
  HIGH: "bg-risk-high/15 text-risk-high border-risk-high/30",
  CRITICAL: "bg-risk-critical/15 text-risk-critical border-risk-critical/40",
};

export function riskColor(level: RiskLevel): string {
  return {
    LOW: "var(--color-risk-low)",
    MEDIUM: "var(--color-risk-medium)",
    HIGH: "var(--color-risk-high)",
    CRITICAL: "var(--color-risk-critical)",
  }[level];
}

export default function RiskBadge({ level, className = "" }: { level: RiskLevel; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold tracking-wide font-mono ${STYLES[level]} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: riskColor(level) }} />
      {level}
    </span>
  );
}
