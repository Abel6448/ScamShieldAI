import { useEffect, useState, type FormEvent } from "react";
import { Flag, Users } from "lucide-react";
import { Link } from "react-router-dom";
import {
  getUrlCommunityReport,
  reportStatusLabel,
  submitCommunityReport,
  type CommunityReport,
} from "../services/cloudData";
import { supabase } from "../services/supabase";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export default function LinkCommunityReport({
  domain,
  category,
  canReport,
}: {
  domain: string;
  category: string;
  canReport: boolean;
}) {
  return <LinkCommunityReportContent key={domain} domain={domain} category={category} canReport={canReport} />;
}

function LinkCommunityReportContent({
  domain,
  category,
  canReport,
}: {
  domain: string;
  category: string;
  canReport: boolean;
}) {
  const [report, setReport] = useState<CommunityReport | null>(null);
  const [displayCount, setDisplayCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(supabase ? null : false);
  const [formOpen, setFormOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getUrlCommunityReport(domain)
      .then((result) => {
        if (active) {
          setReport(result);
          setDisplayCount(result?.report_count ?? null);
        }
      })
      .catch((error: unknown) => {
        if (active) setLookupError(error instanceof Error ? error.message : "Community reports could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [domain]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let active = true;
    void client.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;
        setSignedIn(Boolean(data.session));
        if (error) setSubmitError(error.message);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setSignedIn(false);
        setSubmitError(error instanceof Error ? error.message : "Sign-in status could not be checked.");
      });
    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });
    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    setNotice(null);
    try {
      const submission = await submitCommunityReport({
        reportType: "url",
        indicator: domain.toLowerCase(),
        category,
        description,
      });
      setDisplayCount(submission.reportCount);
      setNotice(submission.alreadyReported
        ? `You already reported this domain. It has ${submission.reportCount} community report${submission.reportCount === 1 ? "" : "s"}.`
        : "Thanks for reporting this domain. The report is unverified until reviewed.");
      setDescription("");
      setFormOpen(false);
      try {
        const latestReport = await getUrlCommunityReport(domain);
        setReport(latestReport);
      } catch (error) {
        setLookupError(error instanceof Error ? error.message : "The updated community report could not be loaded.");
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "The report could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="community-link-report-title">
      <div className="flex items-start gap-3">
        <Users size={18} className="mt-0.5 shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <h3 id="community-link-report-title" className="text-base font-semibold text-text">Community reports</h3>
          {loading ? (
            <p className="mt-2 text-sm text-muted">Checking reports for {domain}…</p>
          ) : lookupError ? (
            <p role="alert" className="mt-2 text-sm text-risk-high">{lookupError}</p>
          ) : report ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="text-sm text-text">
                {displayCount ?? report.report_count} community report{(displayCount ?? report.report_count) === 1 ? "" : "s"} for this domain
              </p>
              <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                report.verification_status === "confirmed"
                  ? "border-risk-low/30 bg-risk-low/10 text-risk-low"
                  : "border-risk-medium/30 bg-risk-medium/10 text-risk-medium"
              }`}>
                {reportStatusLabel(report.verification_status)}
              </span>
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted">No community reports for this domain yet.</p>
          )}
          <p className="mt-2 text-xs leading-relaxed text-faint">
            Reports are user-submitted allegations, not proof the site is a scam. Only the domain is shared; URL paths and query parameters are not.
          </p>

          {notice && <p role="status" className="mt-3 text-sm text-brand">{notice}</p>}
          {submitError && <p role="alert" className="mt-3 text-sm text-risk-high">{submitError}</p>}

          {canReport && !formOpen && (
            signedIn ? (
              <button
                type="button"
                onClick={() => { setFormOpen(true); setSubmitError(null); }}
                className={`mt-4 inline-flex items-center gap-2 rounded-md border border-line px-4 py-2 text-sm font-medium text-text hover:border-brand/50 ${FOCUS}`}
              >
                <Flag size={14} /> Report this link
              </button>
            ) : signedIn === false ? (
              <Link
                to="/login"
                className={`mt-4 inline-flex items-center gap-2 rounded-md border border-line px-4 py-2 text-sm font-medium text-text hover:border-brand/50 ${FOCUS}`}
              >
                <Flag size={14} /> Sign in to report
              </Link>
            ) : (
              <p className="mt-4 text-sm text-muted">Checking sign-in status…</p>
            )
          )}

          {canReport && formOpen && (
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <label htmlFor="community-link-report-description" className="block text-sm font-medium text-text">
                Why do you think this domain is suspicious?
              </label>
              <textarea
                id="community-link-report-description"
                required
                minLength={10}
                maxLength={2000}
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe what you experienced. Do not include passwords, OTPs, or private information."
                className="w-full rounded-md border border-line bg-panel-2 px-3 py-2.5 text-sm leading-relaxed text-text outline-none placeholder:text-faint focus:border-brand/50"
              />
              <p className="text-xs text-faint">
                Your explanation is public; your account identity is not shown with the report.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`rounded-md bg-brand px-4 py-2 text-sm font-semibold text-brand-ink disabled:opacity-60 ${FOCUS}`}
                >
                  {submitting ? "Submitting…" : "Submit report"}
                </button>
                <button
                  type="button"
                  onClick={() => { setFormOpen(false); setSubmitError(null); }}
                  disabled={submitting}
                  className={`rounded-md border border-line px-4 py-2 text-sm text-muted hover:text-text ${FOCUS}`}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
