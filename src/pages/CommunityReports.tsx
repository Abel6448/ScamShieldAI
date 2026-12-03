import { useEffect, useState, type FormEvent } from "react";
import {
  getCommunityReports,
  reportStatusLabel,
  submitCommunityReport,
  type CommunityReport,
} from "../services/cloudData";
import { Link } from "react-router-dom";
import { supabase } from "../services/supabase";

const REPORT_TYPES = [
  ["phone", "Phone number"],
  ["url", "Website / URL"],
  ["email", "Email address"],
  ["job", "Job or internship offer"],
  ["payment", "Payment request"],
  ["message", "Message"],
  ["crypto", "Cryptocurrency"],
];

export default function CommunityReports() {
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [query, setQuery] = useState("");
  const [reportType, setReportType] = useState("message");
  const [indicator, setIndicator] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(() =>
    supabase ? null : "Supabase is not configured.",
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(() => Boolean(supabase));
  const [submitting, setSubmitting] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(() => supabase ? null : false);

  async function loadReports(search: string) {
    setLoading(true);
    setError(null);
    try {
      setReports(await getCommunityReports(search));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load reports.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      setSignedIn(Boolean(data.session));
    });
    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });
    getCommunityReports()
      .then((items) => { if (active) setReports(items); })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load reports.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const submission = await submitCommunityReport({ reportType, indicator, category, description });
      setNotice(submission.alreadyReported
        ? `You already reported this indicator. It has ${submission.reportCount} community report${submission.reportCount === 1 ? "" : "s"}.`
        : "Report submitted. It is labelled unverified until reviewed.");
      setIndicator("");
      setCategory("");
      setDescription("");
      await loadReports(query);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit the report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-10 lg:px-14">
      <h1 className="text-2xl font-semibold text-text">Community scam reports</h1>
      <p className="mt-2 text-sm text-muted">
        Search reports or share a suspicious indicator. Community reports are allegations, not proof of fraud.
      </p>

      {error && <p role="alert" className="mt-4 text-sm text-risk-high">{error}</p>}

      {signedIn ? (
      <form onSubmit={handleSubmit} className="mt-6 grid gap-3 rounded-xl border border-line bg-panel p-5 sm:grid-cols-2">
        <h2 className="text-base font-semibold text-text sm:col-span-2">Submit a report</h2>
        <label className="text-sm text-muted">
          Report type
          <select value={reportType} onChange={(event) => setReportType(event.target.value)} className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2 text-text">
            {REPORT_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-sm text-muted">
          Category
          <input required minLength={2} maxLength={100} value={category} onChange={(event) => setCategory(event.target.value)} placeholder="e.g. Fake job offer" className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2 text-text" />
        </label>
        <label className="text-sm text-muted sm:col-span-2">
          Reported indicator
          <input required minLength={3} maxLength={300} value={indicator} onChange={(event) => setIndicator(event.target.value)} placeholder="Phone number, URL, email, or other identifier" className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2 text-text" />
        </label>
        <label className="text-sm text-muted sm:col-span-2">
          Description
          <textarea required minLength={10} maxLength={2000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe what happened. Avoid sharing passwords, OTPs, or private information." className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2 text-text" />
        </label>
        {notice && <p role="status" className="text-sm text-brand sm:col-span-2">{notice}</p>}
        <button
          type="submit"
          disabled={submitting}
          className="w-fit rounded-md bg-brand px-4 py-2 text-sm font-semibold text-brand-ink disabled:cursor-wait disabled:opacity-60"
        >
          {submitting ? "Submitting…" : "Submit report"}
        </button>
      </form>
      ) : (
        <div className="mt-6 rounded-xl border border-line bg-panel p-5">
          <h2 className="text-base font-semibold text-text">Submit a report</h2>
          <p className="mt-2 text-sm text-muted">
            {signedIn === null
              ? "Checking your sign-in status…"
              : "Sign in to submit a report. Supabase verifies your account and its database policies restrict report access."}
          </p>
          {signedIn === false && supabase && (
            <Link to="/login" className="mt-4 inline-block rounded-md bg-brand px-4 py-2 text-sm font-semibold text-brand-ink">
              Sign in
            </Link>
          )}
        </div>
      )}

      <form onSubmit={(event) => { event.preventDefault(); void loadReports(query); }} className="mt-8 flex gap-2">
        <input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={80} placeholder="Search reports" className="min-w-0 flex-1 rounded-md border border-line bg-panel px-3 py-2 text-sm text-text" />
        <button className="rounded-md border border-line px-4 py-2 text-sm text-muted hover:text-text">Search</button>
      </form>

      <div className="mt-4 space-y-3">
        {loading && <p className="text-sm text-muted">Loading community reports…</p>}
        {!loading && reports.length === 0 && <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">No reports found.</p>}
        {reports.map((report) => (
          <article key={report.id} className="rounded-xl border border-line bg-panel p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-medium text-text">{report.indicator}</h2>
              <span className={`rounded border px-2 py-1 text-[10px] font-semibold uppercase ${
                report.verification_status === "confirmed"
                  ? "border-risk-low/30 bg-risk-low/10 text-risk-low"
                  : "border-risk-medium/30 bg-risk-medium/10 text-risk-medium"
              }`}>
                {reportStatusLabel(report.verification_status)}
              </span>
            </div>
            <p className="mt-2 text-sm text-muted">{report.description}</p>
            <p className="mt-3 text-xs text-faint">
              {report.category} · {report.report_type} · {report.report_count} report{report.report_count === 1 ? "" : "s"} · {new Date(report.reported_at).toLocaleDateString()}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
