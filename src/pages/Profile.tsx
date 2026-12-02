import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../services/supabase";

export default function Profile() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!supabase) {
        setError("Supabase is not configured. Add the project URL and publishable key to use cloud profiles.");
        setLoading(false);
        return;
      }
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        setError(sessionError.message);
        setLoading(false);
        return;
      }
      const user = sessionData.session?.user;
      if (!user) {
        setLoading(false);
        return;
      }
      setUserId(user.id);
      setEmail(user.email ?? "");
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("display_name,email")
        .eq("id", user.id)
        .single();
      if (!active) return;
      if (profileError) setError(profileError.message);
      else {
        setDisplayName(data.display_name ?? "");
        setEmail(data.email ?? user.email ?? "");
      }
      setLoading(false);
    }
    void loadProfile();
    return () => { active = false; };
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !userId) return;
    setError(null);
    setMessage(null);
    const { error: saveError } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim() })
      .eq("id", userId);
    if (saveError) setError(saveError.message);
    else setMessage("Profile updated.");
  }

  if (!userId && !loading) {
    return (
      <div className="mx-auto max-w-xl px-6 py-12">
        <div className="rounded-xl border border-line bg-panel p-6">
          <h1 className="text-xl font-semibold text-text">Your profile</h1>
          <p className="mt-2 text-sm text-muted">{error || "Sign in to view your account profile."}</p>
          <Link to="/login" className="mt-4 inline-block text-sm text-brand hover:underline">Sign in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-12">
      <div className="rounded-xl border border-line bg-panel p-6">
        <h1 className="text-xl font-semibold text-text">Your profile</h1>
        {loading ? <p className="mt-4 text-sm text-muted">Loading profile…</p> : (
          <form onSubmit={saveProfile} className="mt-5 space-y-4">
            <label className="block text-sm text-muted">
              Email
              <input value={email} readOnly className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2 text-text" />
            </label>
            <label className="block text-sm text-muted">
              Display name
              <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={100} className="mt-1.5 w-full rounded-md border border-line bg-panel-2 px-3 py-2 text-text" />
            </label>
            {error && <p role="alert" className="text-sm text-risk-high">{error}</p>}
            {message && <p role="status" className="text-sm text-brand">{message}</p>}
            <button className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-brand-ink">Save profile</button>
          </form>
        )}
      </div>
    </div>
  );
}
