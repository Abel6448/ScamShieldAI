import { useEffect, useState } from "react";
import { Trash2, Eye, EyeOff, XCircle } from "lucide-react";
import { getHistory, deleteFromHistory, clearHistory } from "../services/storage";
import type { AnalysisResult } from "../types";
import RiskBadge from "../components/RiskBadge";
import ResultsPanel from "../components/ResultsPanel";
import { supabase } from "../services/supabase";
import { deleteCloudHistory, getCloudHistory } from "../services/cloudData";

const TYPE_LABELS: Record<string, string> = {
  message: "Message",
  email: "Email",
  job: "Job Offer",
  payment: "Payment Request",
  url: "Website URL",
  other: "Other content",
};

export default function HistoryPage() {
  const [items, setItems] = useState<AnalysisResult[]>(() => getHistory());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [cloudMode, setCloudMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    const loadCloud = async () => {
      if (!active) return;
      setLoading(true);
      setError(null);
      try {
        const cloudItems = await getCloudHistory();
        if (active) {
          const localItems = getHistory();
          const cloudIds = new Set(cloudItems.map((item) => item.id));
          setItems([...cloudItems, ...localItems.filter((item) => !cloudIds.has(item.id))]);
          setCloudMode(true);
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load cloud history.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) {
        setError(sessionError.message);
      } else if (data.session) {
        void loadCloud();
      } else {
        setItems(getHistory());
        setCloudMode(false);
      }
    });
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setItems(getHistory());
        setCloudMode(false);
        setLoading(false);
        setError(null);
      } else {
        window.setTimeout(() => { void loadCloud(); }, 0);
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleDelete(id: string) {
    setError(null);
    if (cloudMode) {
      try {
        await deleteCloudHistory(id);
      } catch (deleteError) {
        setError(deleteError instanceof Error ? deleteError.message : "Could not delete the cloud scan.");
        return;
      }
    }
    deleteFromHistory(id);
    setItems((current) => cloudMode ? current.filter((item) => item.id !== id) : getHistory());
    if (expanded === id) setExpanded(null);
  }

  async function handleClearAll() {
    if (cloudMode) {
      try {
        await Promise.all(items.map((item) => deleteCloudHistory(item.id)));
      } catch (deleteError) {
        setError(deleteError instanceof Error ? deleteError.message : "Could not clear cloud history.");
        return;
      }
    }
    clearHistory();
    setItems([]);
    setExpanded(null);
    setConfirmClear(false);
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-10 lg:px-14">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text">Scan history</h1>
          <p className="mt-2 text-sm text-muted">
            {cloudMode ? "Private scan history from your signed-in account." : "Scan history stored in this browser."}
          </p>
        </div>
        {items.length > 0 && (
          <button
            onClick={() => setConfirmClear(true)}
            className="flex items-center gap-2 rounded-md border border-line px-3.5 py-2 text-sm text-muted hover:border-risk-critical/40 hover:text-risk-critical"
          >
            <Trash2 size={14} /> Clear history
          </button>
        )}
      </div>
      {cloudMode && <p className="mt-3 text-xs text-brand">Cloud reports contain only a short preview; full submitted content is not retained there.</p>}
      {loading && <p className="mt-5 text-sm text-muted">Loading scan history…</p>}
      {error && <p role="alert" className="mt-5 text-sm text-risk-high">{error}</p>}

      {confirmClear && (
        <div className="mt-5 flex items-center justify-between rounded-lg border border-risk-critical/30 bg-risk-critical/10 px-4 py-3">
          <p className="text-sm text-text">Delete all {items.length} scan records? This can't be undone.</p>
          <div className="flex gap-2">
            <button onClick={handleClearAll} className="rounded-md bg-risk-critical px-3 py-1.5 text-xs font-semibold text-ink">
              Delete all
            </button>
            <button onClick={() => setConfirmClear(false)} className="rounded-md border border-line px-3 py-1.5 text-xs text-muted">
              Cancel
            </button>
          </div>
        </div>
      )}

      {!loading && items.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-line py-14 text-center">
          <p className="text-sm text-muted">No scans yet.</p>
          <p className="mt-1 text-xs text-faint">Run an analysis to see it appear here.</p>
        </div>
      ) : !loading && (
        <div className="mt-6 space-y-3">
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-line bg-panel">
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <RiskBadge level={item.riskLevel} />
                    <span className="rounded border border-line-soft px-2 py-0.5 font-mono text-[10px] text-faint">
                      {TYPE_LABELS[item.inputType]}
                    </span>
                    <span className="font-mono text-[11px] text-faint">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-2 truncate text-sm text-muted">{item.inputPreview}</p>
                  <p className="mt-1 text-xs text-faint">{item.category} · Score {item.riskScore}/100</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => setExpanded(expanded === item.id ? null : item.id)}
                    className="flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-xs text-muted hover:text-text"
                  >
                    {expanded === item.id ? <EyeOff size={13} /> : <Eye size={13} />}
                    {expanded === item.id ? "Hide" : "View Result"}
                  </button>
                  <button
                    onClick={() => { void handleDelete(item.id); }}
                    className="flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-xs text-muted hover:border-risk-critical/40 hover:text-risk-critical"
                  >
                    <XCircle size={13} />
                    Delete
                  </button>
                </div>
              </div>
              {expanded === item.id && (
                <div className="border-t border-line p-4">
                  <ResultsPanel result={item} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
