import projeniusLogo from "../../../assets/images/branding/projenius-logo.png";
import "./navbar.css";

export default function Navbar({ employee, onLogout, theme = "light", onToggleTheme, unreadNotificationCount = 0 }) {
  const initials = employee?.name?.split(" ").map(part => part[0]).slice(0, 2).join("") || "";
  const accountLabel = employee?.name
    ? `Signed in as ${employee.name}${employee.id ? `, employee ID ${employee.id}` : ""}`
    : "Signed in staff account";

  return <header className="portal-navbar">
    <a className="portal-topbar-brand" href="/dashboard" data-app-link>
      <img src={projeniusLogo} alt="ProJenius Innovation Technology Private Limited" />
      <span>ProJenius<small>STAFF PORTAL</small></span>
    </a>
    <div className="portal-navbar-breadcrumb"><span>Workspace / </span><strong>Staff portal</strong></div>
    <section className="portal-navbar-controls" aria-label="Staff account controls">
      <p className="portal-navbar-account"><strong className="portal-navbar-account-id">{employee?.id}</strong><small className="portal-navbar-account-name">{employee?.name}</small></p>
      <a className="portal-navbar-notifications" href="/notifications" data-app-link aria-label={unreadNotificationCount ? `Notifications, ${unreadNotificationCount} unread` : "Notifications"}>
        <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
        {unreadNotificationCount > 0 && <b className="portal-navbar-notification-count">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</b>}
      </a>
      <button type="button" className="portal-theme-toggle" onClick={onToggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} aria-pressed={theme === "dark"} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
        {theme === "dark"
          ? <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></svg>
          : <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.5 15.4A8.5 8.5 0 0 1 8.6 3.5 8.5 8.5 0 1 0 20.5 15.4Z" /></svg>}
      </button>
      <span className="portal-navbar-profile" role="group" aria-label={accountLabel}>{employee?.profilePhotoUrl ? <img className="portal-navbar-avatar" src={employee.profilePhotoUrl} alt="" /> : <span className="portal-navbar-avatar" aria-hidden="true">{initials}</span>}</span>
      <button type="button" className="portal-navbar-logout" onClick={onLogout} title="Sign out" aria-label="Sign out"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></svg></button>
    </section>
  </header>;
}
