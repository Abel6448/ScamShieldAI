import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  ShieldCheck,
  LayoutDashboard,
  ScanSearch,
  History,
  BarChart3,
  FlaskConical,
  Lightbulb,
  Info,
  Menu,
  X,
  LogOut,
  LogIn,
  FileWarning,
} from "lucide-react";
import { supabase } from "../services/supabase";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/analyze", label: "Analyze", icon: ScanSearch },
  { to: "/history", label: "History", icon: History },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/testing", label: "Testing", icon: FlaskConical },
  { to: "/design-thinking", label: "Design Thinking", icon: Lightbulb },
  { to: "/about", label: "About", icon: Info },
  { to: "/reports", label: "Community Reports", icon: FileWarning },
];

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

function Brand() {
  return (
    <div className="flex items-center gap-3 px-1">
      <div className="flex h-9 w-9 items-center justify-center rounded-md border border-brand/30 bg-brand/10">
        <ShieldCheck size={18} className="text-brand" />
      </div>
      <span className="font-mono text-base font-semibold tracking-tight text-text">
        ScamShield<span className="text-brand"> AI</span>
      </span>
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(supabase));
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setAuthError("Account status could not be checked. Try refreshing the page.");
        else setEmail(data.session?.user.email ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setAuthError("Account status could not be checked. Try refreshing the page.");
        setAuthLoading(false);
      });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email ?? null);
      setAuthError(null);
      setAuthLoading(false);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleSignOut() {
    if (!supabase) return;
    setAuthError(null);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) setAuthError("Sign out could not be completed. Please try again.");
    } catch {
      setAuthError("Sign out could not be completed. Please try again.");
    }
  }

  return (
    <div className="min-h-screen bg-ink lg:flex">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-ink px-4 py-3 lg:hidden">
        <Brand />
        <button
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={`rounded-md border border-line p-2.5 text-muted hover:text-text ${FOCUS}`}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>
      {open && (
        <nav className="border-b border-line bg-panel px-3 py-2 lg:hidden">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-3 text-base ${FOCUS} ${
                  isActive ? "bg-brand/10 font-medium text-brand" : "text-muted"
                }`
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
          <div className="mt-2 border-t border-line pt-2">
            {authLoading ? (
              <p className="px-3 py-3 text-sm text-muted">Checking account…</p>
            ) : email ? (
              <button
                onClick={handleSignOut}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-3 text-left text-base text-muted ${FOCUS}`}
              >
                <LogOut size={18} /> Sign out
              </button>
            ) : (
              <NavLink
                to="/login"
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-md px-3 py-3 text-base text-muted ${FOCUS}`}
              >
                <LogIn size={18} /> Sign in
              </NavLink>
            )}
          </div>
          {authError && <p role="alert" className="px-3 py-2 text-xs text-risk-high">{authError}</p>}
        </nav>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col overflow-y-auto border-r border-line bg-panel px-4 py-6 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <Brand />
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2.5 text-[15px] transition-colors ${FOCUS} ${
                  isActive
                    ? "bg-brand/10 font-medium text-brand"
                    : "text-muted hover:bg-panel-2 hover:text-text"
                }`
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <p className="rounded-lg border border-line-soft bg-panel-2 px-3 py-3 text-xs leading-relaxed text-muted">
          Guest scans stay in this browser. AI scans use the configured server; signed-in history can sync to your private account.
        </p>
        <div className="mt-3 border-t border-line pt-4">
          {authLoading ? (
            <p className="px-1 text-sm text-muted">Checking account…</p>
          ) : email ? (
            <div className="flex items-center justify-between gap-2">
              <NavLink
                to="/profile"
                className={`truncate rounded text-sm text-muted hover:text-brand ${FOCUS}`}
                title={email}
              >
                {email}
              </NavLink>
              <button
                onClick={handleSignOut}
                aria-label="Sign out"
                className={`rounded p-2 text-muted hover:text-text ${FOCUS}`}
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <NavLink to="/login" className={`rounded text-sm text-brand hover:underline ${FOCUS}`}>
              Sign in / Create account
            </NavLink>
          )}
          {authError && <p role="alert" className="mt-2 px-1 text-xs text-risk-high">{authError}</p>}
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}