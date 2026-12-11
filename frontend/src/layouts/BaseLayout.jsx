import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";

const NAV_ITEMS = [
  { path: "/dashboard", label: "Overview", icon: "LayoutDashboard", end: true },
  {
    path: "/dashboard/predictions",
    label: "Predictions",
    icon: "BrainCircuit",
  },
  {
    path: "/dashboard/cooling-alerts",
    label: "Cooling Alerts",
    icon: "BellRing",
  },
  {
    path: "/dashboard/system-status",
    label: "System Status",
    icon: "ServerCog",
  },
];

const PAGE_CONTEXT = {
  Overview: "A concise view of forecasts, alerts, and platform health.",
  Predictions: "Review recorded ANN forecasts and model performance.",
  "Cooling Alerts": "Review and manage threshold alerts from recorded data.",
  "System Status": "Inspect backend-reported service and model availability.",
};

function NavigationIcon({ name }) {
  const sharedProps = {
    "aria-hidden": true,
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    strokeWidth: 1.7,
    viewBox: "0 0 24 24",
  };

  if (name === "LayoutDashboard") {
    return (
      <svg {...sharedProps}>
        <rect x="3" y="3" width="8" height="8" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="11" width="7" height="10" rx="1.5" />
        <rect x="3" y="14" width="8" height="7" rx="1.5" />
      </svg>
    );
  }

  if (name === "BrainCircuit") {
    return (
      <svg {...sharedProps}>
        <path d="M12 8.5a3.5 3.5 0 0 0-6.7-1.3 3.6 3.6 0 0 0-.8 7A3.5 3.5 0 0 0 8 20h4" />
        <path d="M12 8.5a3.5 3.5 0 0 1 6.7-1.3 3.6 3.6 0 0 1 .8 7A3.5 3.5 0 0 1 16 17" />
        <path d="M12 5v14m0-7h4m0 0V9h3m-3 3v4h3" />
        <circle cx="20" cy="9" r="1" />
        <circle cx="20" cy="16" r="1" />
      </svg>
    );
  }

  if (name === "BellRing") {
    return (
      <svg {...sharedProps}>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4m5-17 2-2m-14 0L5 0" />
      </svg>
    );
  }

  return (
    <svg {...sharedProps}>
      <rect x="3" y="3" width="13" height="8" rx="1.5" />
      <rect x="3" y="13" width="13" height="8" rx="1.5" />
      <path d="M6 7h.01M6 17h.01m3-10h4m-4 10h4" />
      <circle cx="19" cy="15" r="3" />
      <path d="M19 10.5v1.3m0 6.4v1.3m4.5-4.5h-1.3m-6.4 0h-1.3m6.7-3.2-.9.9m-4.6 4.6-.9.9m6.4 0-.9-.9m-4.6-4.6-.9-.9" />
    </svg>
  );
}

export default function BaseLayout({ children, onLogout, username }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const activeItem = NAV_ITEMS.find(
    (item) =>
      location.pathname === item.path ||
      (!item.end && location.pathname.startsWith(`${item.path}/`)),
  );
  const activePage = activeItem?.label ?? "Overview";
  const accountName =
    typeof username === "string" && username.trim()
      ? username.trim()
      : "Account";
  const avatarInitial = accountName.slice(0, 1).toUpperCase();

  return (
    <div className={`dashboard-shell${sidebarOpen ? " sidebar-open" : ""}`}>
      <aside className="dashboard-sidebar" aria-label="Dashboard navigation">
        <NavLink
          className="sidebar-brand"
          to="/dashboard"
          onClick={() => setSidebarOpen(false)}
          aria-label="Data Center Cooling Intelligence home"
        >
          <span className="sidebar-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path
                d="M16 3.5v25M5.2 9.75l21.6 12.5M5.2 22.25l21.6-12.5M11.5 6.1l4.5 2.6 4.5-2.6M11.5 25.9l4.5-2.6 4.5 2.6M4.6 14.3l4.5 2.6-4.5 2.6M27.4 14.3l-4.5 2.6 4.5 2.6"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="sidebar-brand-copy">
            <strong>Data Center Cooling</strong>
            <small>INTELLIGENCE</small>
          </span>
        </NavLink>

        <div className="sidebar-caption">WORKSPACE</div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              className={({ isActive }) =>
                `sidebar-link${isActive ? " active" : ""}`
              }
              end={item.end}
              key={item.path}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sidebar-nav-icon">
                <NavigationIcon name={item.icon} />
              </span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-secure-note">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 1.5l5 2v3.7c0 3.3-2.1 5.7-5 7.3-2.9-1.6-5-4-5-7.3V3.5l5-2z"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <path
                d="M5.8 7.8l1.5 1.5 3-3"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>AUTHENTICATED WORKSPACE</span>
          </div>
          <div className="sidebar-profile">
            <span className="user-avatar" aria-hidden="true">
              {avatarInitial}
            </span>
            <span className="sidebar-profile-copy">
              <strong>{accountName}</strong>
              <small>Signed in</small>
            </span>
          </div>
          <button className="sidebar-logout" type="button" onClick={onLogout}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M10 17l5-5-5-5m5 5H3m9-9h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="dashboard-workspace">
        <header className="dashboard-topbar">
          <div className="topbar-title-group">
            <button
              className="mobile-menu-button"
              type="button"
              aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
            <div className="topbar-page-context">
              <nav className="topbar-breadcrumb" aria-label="Breadcrumb">
                <span>Workspace</span>
                <span aria-hidden="true">/</span>
                <span>{activePage}</span>
              </nav>
              <h1>{activePage}</h1>
              <p>{PAGE_CONTEXT[activePage]}</p>
            </div>
          </div>
          <div className="topbar-user">
            <span className="user-avatar" aria-hidden="true">
              {avatarInitial}
            </span>
            <span className="topbar-user-copy">
              <strong className="topbar-username">{accountName}</strong>
              <small>Authenticated account</small>
            </span>
          </div>
        </header>
        <main className="dashboard-main">{children}</main>
      </div>
    </div>
  );
}
