import type { RiskLevel } from "../types";
import { riskColor } from "./RiskBadge";

export default function RiskGauge({ score, level, size = 176 }: { score: number; level: RiskLevel; size?: number }) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const dash = c * pct;
  const color = riskColor(level);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--color-line)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          style={{ transition: "stroke-dasharray 700ms ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono-num text-4xl font-semibold leading-none" style={{ color }}>
          {score}
        </span>
        <span className="mt-1 text-[11px] uppercase tracking-wider text-faint">/ 100</span>
      </div>
    </div>
  );
}
