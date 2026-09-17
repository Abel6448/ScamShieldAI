import { useState } from "react";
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
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/analyze", label: "Analyze", icon: ScanSearch },
  { to: "/history", label: "History", icon: History },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/testing", label: "Testing", icon: FlaskConical },
  { to: "/design-thinking", label: "Design Thinking", icon: Lightbulb },
  { to: "/about", label: "About", icon: Info },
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
            Local-first prototype. All scans and history stay in your browser — nothing is uploaded to a server.
          </p>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
