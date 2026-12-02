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

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-1">
      <div className="flex h-8 w-8 items-center justify-center rounded-md border border-brand/30 bg-brand/10">
        <ShieldCheck size={17} className="text-brand" />
      </div>
      <span className="font-mono text-[15px] font-semibold tracking-tight text-text">
        ScamShield<span className="text-brand"> AI</span>
      </span>
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) console.error("Sign out failed.");
  }

  return (
    <div className="min-h-screen bg-ink lg:flex">
      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-line bg-ink px-4 py-3 lg:hidden">
        <Brand />
        <button
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
          className="rounded-md border border-line p-2 text-muted"
        >
          {open ? <X size={18} /> : <Menu size={18} />}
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
                `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm ${
                  isActive ? "bg-brand/10 text-brand" : "text-muted"
                }`
              }
            >
              <item.icon size={16} />
              {item.label}
            </NavLink>
          ))}
          {email ? (
            <button onClick={handleSignOut} className="flex items-center gap-3 px-3 py-2.5 text-sm text-muted">
              <LogOut size={16} /> Sign out
            </button>
          ) : (
            <NavLink to="/login" onClick={() => setOpen(false)} className="flex items-center gap-3 px-3 py-2.5 text-sm text-muted">
              <LogOut size={16} /> Sign in
            </NavLink>
          )}
        </nav>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-panel px-4 py-6 lg:flex">
        <Brand />
        <nav className="mt-8 flex flex-1 flex-col gap-0.5">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                  isActive
                    ? "bg-brand/10 text-brand"
                    : "text-muted hover:bg-panel-2 hover:text-text"
                }`
              }
            >
              <item.icon size={16} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="rounded-lg border border-line-soft bg-panel-2 px-3 py-3">
          <p className="text-[11px] leading-relaxed text-faint">
            Guest scans stay in this browser. AI scans use the configured server; signed-in history can sync to your private account.
          </p>
        </div>
        <div className="mt-3 border-t border-line pt-3">
          {email ? (
            <div className="flex items-center justify-between gap-2">
              <NavLink to="/profile" className="truncate text-xs text-muted hover:text-brand" title={email}>{email}</NavLink>
              <button onClick={handleSignOut} aria-label="Sign out" className="rounded p-1.5 text-muted hover:text-text">
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <NavLink to="/login" className="text-xs text-brand hover:underline">Sign in / Create account</NavLink>
          )}
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
