import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import { supabase } from "../services/supabase";

type AuthMode = "login" | "signup" | "reset" | "update";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const GENERIC_SIGNUP_MESSAGE = "If this address can be used, you’ll receive an email with next steps. You can also try signing in or resetting your password.";

const MODE_DETAILS: Record<AuthMode, { title: string; submit: string }> = {
  login: { title: "Welcome back", submit: "Sign in" },
  signup: { title: "Create your account", submit: "Create account" },
  reset: { title: "Reset your password", submit: "Send reset link" },
  update: { title: "Choose a new password", submit: "Update password" },
};

const BENEFITS = [
  "Save scan history to your private account",
  "Revisit previous scam analyses",
  "Submit and track community scam reports",
  "Review your personal scan activity",
  "Help improve shared scam intelligence",
];

function getAuthErrorMessage(error: unknown): string {
  const code = getAuthErrorCode(error);
  switch (code) {
    case "invalid_credentials":
      return "That email and password combination was not recognized.";
    case "email_not_confirmed":
      return "Confirm your email address before signing in.";
    case "weak_password":
      return "Choose a stronger password with at least 8 characters.";
    case "over_email_send_rate_limit":
      return "Too many email requests. Please wait a while and try again.";
    case "signup_disabled":
      return "New accounts are currently disabled for this Supabase project.";
    case "session_not_found":
      return "This password-reset link is no longer valid. Request a new one.";
    default:
      return "Authentication could not be completed. Check your connection and try again.";
  }
}

function getAuthErrorCode(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : "";
}

function AuthForm({ mode, children }: { mode: AuthMode; children: ReactNode }) {
  return (
    <section className="w-full rounded-xl border border-line bg-panel p-5 shadow-xl shadow-black/10 sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-brand/30 bg-brand/10">
          <ShieldCheck size={19} className="text-brand" />
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-brand">ScamShield AI</p>
          <h1 className="text-xl font-semibold text-text">{MODE_DETAILS[mode].title}</h1>
        </div>
      </div>
      {children}
    </section>
  );
}

export default function AuthPage({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    if (!supabase) {
      setError("Account services are not configured. Add the Supabase project URL and publishable key to the environment.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() } },
        });
        if (authError) throw authError;
        if (!data.session) {
          setMessage(GENERIC_SIGNUP_MESSAGE);
        } else {
          navigate("/");
        }
      } else if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        navigate("/");
      } else if (mode === "reset") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/update-password`,
        });
        if (authError) throw authError;
        setMessage("If an account exists for this address, Supabase will email a password reset link.");
      } else {
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) throw authError;
        setMessage("Password updated. You can now use your new password.");
        setPassword("");
      }
    } catch (authError) {
      if (mode === "signup" && getAuthErrorCode(authError) === "user_already_exists") {
        setMessage(GENERIC_SIGNUP_MESSAGE);
      } else {
        setError(getAuthErrorMessage(authError));
      }
    } finally {
      setLoading(false);
    }
  }

  const form = (
    <AuthForm mode={mode}>
      <p className="text-sm leading-relaxed text-muted">
        {mode === "signup"
          ? "Create an account to keep your scans and reports connected to you."
          : mode === "login"
            ? "Sign in to return to your private scan history and community reports."
            : "Use Supabase Auth to manage your account securely."}
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {mode === "signup" && (
          <label className="block text-sm font-medium text-muted">
            Display name <span className="font-normal text-faint">(optional)</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              autoComplete="name"
              disabled={loading}
              className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2.5 text-text outline-none focus:border-brand/50 disabled:opacity-60"
            />
          </label>
        )}
        {mode !== "update" && (
          <label className="block text-sm font-medium text-muted">
            Email
            <input
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              disabled={loading}
              className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2.5 text-text outline-none focus:border-brand/50 disabled:opacity-60"
            />
          </label>
        )}
        {mode !== "reset" && (
          <label className="block text-sm font-medium text-muted">
            {mode === "update" ? "New password" : "Password"}
            <input
              type="password"
              required
              minLength={mode === "login" ? undefined : 8}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === "update" ? "new-password" : mode === "login" ? "current-password" : "new-password"}
              disabled={loading}
              className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2.5 text-text outline-none focus:border-brand/50 disabled:opacity-60"
            />
            {mode !== "login" && (
              <span className="mt-1 block text-xs font-normal text-faint">Use at least 8 characters.</span>
            )}
          </label>
        )}

        {error && <p role="alert" className="rounded-md border border-risk-high/25 bg-risk-high/10 px-3 py-2 text-sm text-risk-high">{error}</p>}
        {message && <p role="status" className="rounded-md border border-brand/25 bg-brand/5 px-3 py-2 text-sm text-brand">{message}</p>}

        <button
          type="submit"
          disabled={loading}
          className={`inline-flex w-full items-center justify-center gap-2 rounded-md bg-brand px-4 py-3 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand/90 disabled:cursor-wait disabled:opacity-60 ${FOCUS}`}
        >
          {loading ? "Please wait…" : MODE_DETAILS[mode].submit}
          {!loading && <ArrowRight size={15} />}
        </button>
      </form>

      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-line-soft pt-4 text-sm">
        {mode !== "login" && <Link className={`rounded text-muted hover:text-brand ${FOCUS}`} to="/login">Sign in</Link>}
        {mode !== "signup" && <Link className={`rounded text-muted hover:text-brand ${FOCUS}`} to="/signup">Create account</Link>}
        {mode !== "reset" && mode !== "update" && <Link className={`rounded text-muted hover:text-brand ${FOCUS}`} to="/reset-password">Forgot password?</Link>}
      </div>
    </AuthForm>
  );

  if (mode === "login" || mode === "signup") {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] w-full max-w-6xl items-center px-4 py-6 sm:px-6 lg:min-h-screen lg:px-10 lg:py-8">
        <div className="grid w-full items-center gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(360px,0.95fr)] lg:gap-12">
          <div className="order-1 lg:order-2">{form}</div>
          <aside className="order-2 rounded-xl border border-line-soft bg-panel-2/60 p-5 sm:p-7 lg:order-1">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-xs font-medium text-brand">
              <ShieldCheck size={14} /> A private account, when you want one
            </span>
            <h2 className="mt-4 text-2xl font-semibold leading-tight text-text sm:text-3xl">
              {mode === "signup" ? "Keep your scam checks close." : "Your scans, ready when you need them."}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
              {mode === "signup"
                ? "You can scan as a guest. An account adds private history and community tools; it is not required for basic checks."
                : "Scanning is available without an account. Sign in to access the private features tied to your account."}
            </p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5 text-sm leading-relaxed text-text">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
                    <Check size={13} />
                  </span>
                  {benefit}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-xs leading-relaxed text-faint">
                Guest scans stay in this browser. AI and reputation checks may use configured external providers.
              </p>
              <Link to="/analyze" className={`shrink-0 rounded text-sm font-medium text-brand hover:underline ${FOCUS}`}>
                Continue as guest
              </Link>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  return <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md items-center px-4 py-6 sm:px-6 lg:min-h-screen">{form}</div>;
}
