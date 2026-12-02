import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../services/supabase";

type AuthMode = "login" | "signup" | "reset" | "update";

const MODE_DETAILS: Record<AuthMode, { title: string; submit: string }> = {
  login: { title: "Sign in", submit: "Sign in" },
  signup: { title: "Create an account", submit: "Create account" },
  reset: { title: "Reset your password", submit: "Send reset link" },
  update: { title: "Choose a new password", submit: "Update password" },
};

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
      setError("Supabase is not configured. Add the project URL and publishable key to your local .env file.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: name } },
        });
        if (authError) throw authError;
        if (!data.session) {
          setMessage("Account created. Check your email to confirm the account, then sign in.");
        } else {
          navigate("/");
        }
      } else if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        navigate("/");
      } else if (mode === "reset") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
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
      setError(authError instanceof Error ? authError.message : "The authentication request failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <div className="rounded-xl border border-line bg-panel p-6 sm:p-8">
        <h1 className="text-2xl font-semibold text-text">{MODE_DETAILS[mode].title}</h1>
        <p className="mt-2 text-sm text-muted">
          {mode === "signup"
            ? "Create an account to keep your scan history in your private cloud account."
            : mode === "login"
              ? "Sign in to access your private cloud scan history."
              : "Use Supabase Auth to manage your account securely."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <label className="block text-sm text-muted">
              Display name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                autoComplete="name"
                className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2 text-text outline-none focus:border-brand/50"
              />
            </label>
          )}
          {mode !== "update" && (
            <label className="block text-sm text-muted">
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2 text-text outline-none focus:border-brand/50"
              />
            </label>
          )}
          {mode !== "reset" && (
            <label className="block text-sm text-muted">
              {mode === "update" ? "New password" : "Password"}
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === "update" ? "new-password" : mode === "login" ? "current-password" : "new-password"}
                className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2 text-text outline-none focus:border-brand/50"
              />
            </label>
          )}

          {error && <p role="alert" className="text-sm text-risk-high">{error}</p>}
          {message && <p role="status" className="text-sm text-brand">{message}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink disabled:opacity-60"
          >
            {loading ? "Please wait…" : MODE_DETAILS[mode].submit}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
          {mode !== "login" && <Link className="hover:text-brand" to="/login">Sign in</Link>}
          {mode !== "signup" && <Link className="hover:text-brand" to="/signup">Create account</Link>}
          {mode !== "reset" && mode !== "update" && <Link className="hover:text-brand" to="/reset-password">Forgot password?</Link>}
        </div>
      </div>
    </div>
  );
}
