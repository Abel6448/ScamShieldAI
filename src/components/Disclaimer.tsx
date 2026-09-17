import { ShieldAlert } from "lucide-react";

export default function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border border-line bg-panel-2 px-4 py-3 text-xs leading-relaxed text-muted ${className}`}>
      <ShieldAlert size={15} className="mt-0.5 shrink-0 text-faint" />
      <p>
        ScamShield AI provides an automated risk assessment based on detected indicators. It does not guarantee that a
        message, website, or offer is legitimate or fraudulent. Always verify suspicious requests through official
        channels.
      </p>
    </div>
  );
}
