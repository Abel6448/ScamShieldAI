import type { LucideIcon } from "lucide-react";

export default function StatCard({
  label,
  value,
  icon: Icon,
  accent = "text-brand",
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-faint">{label}</span>
        <Icon size={16} className={accent} />
      </div>
      <p className="mt-3 font-mono-num text-2xl font-semibold text-text">{value}</p>
    </div>
  );
}
