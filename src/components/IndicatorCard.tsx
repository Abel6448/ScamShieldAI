import { AlertTriangle } from "lucide-react";
import type { Indicator } from "../types";

const SEVERITY_STYLES: Record<Indicator["severity"], string> = {
  HIGH: "text-risk-critical border-risk-critical/30 bg-risk-critical/10",
  MEDIUM: "text-risk-medium border-risk-medium/30 bg-risk-medium/10",
  LOW: "text-risk-low border-risk-low/30 bg-risk-low/10",
};

export default function IndicatorCard({ indicator }: { indicator: Indicator }) {
  return (
    <div className="rounded-lg border border-line bg-panel-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-faint" />
          <h4 className="text-sm font-medium text-text">{indicator.title}</h4>
        </div>
        <span
          className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide ${SEVERITY_STYLES[indicator.severity]}`}
        >
          {indicator.severity} RISK
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{indicator.explanation}</p>
      {indicator.matched.length > 0 && (
        <p className="mt-2 font-mono text-xs text-faint">
          Matched: <span className="text-muted">{indicator.matched.slice(0, 3).join(", ")}</span>
        </p>
      )}
    </div>
  );
}
