import "./sidebar.css";

const items = [
  ["/dashboard", "Home", "home"],
  ["/daily-work-report", "Daily Work Report", "report"],
  ["/attendance", "Attendance", "clock"],
  ["/attendance-summary", "My Attendance Summary", "summary"],
  ["/history", "History", "history"],
  ["/leave", "Request leave", "leave"],
  ["/leave-history", "Leave history", "list"],
  ["/calendar", "Calendar", "calendar"],
  ["/notifications", "Notifications", "bell"],
  ["/profile", "My profile", "profile"],
  ["/support", "Help & support", "help"]
];

const iconPaths = {
  home: ["M3 10.8 12 3l9 7.8", "M5.5 9.5V21h13V9.5", "M9.5 21v-7h5v7"],
  report: ["M6 3h8l4 4v14H6z", "M14 3v5h5", "M9 12h6", "M9 16h6"],
  clock: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", "M12 7v5l3.5 2"],
  summary: ["M5 4h14v17H5z", "M8 2v4", "M16 2v4", "M8 10h8", "M8 14h5", "m8 18 1.5 1.5L12 17"],
  history: ["M3 12a9 9 0 1 0 2.4-6.1L3 8", "M3 3v5h5", "M12 7v5l3 2"],
  leave: ["M12 3v18", "M3 12h18", "M5 5h4", "M15 19h4"],
  list: ["M9 6h11", "M9 12h11", "M9 18h11", "M4 6h.01", "M4 12h.01", "M4 18h.01"],
  calendar: ["M4 5h16v16H4z", "M8 3v4", "M16 3v4", "M4 10h16", "M8 14h2", "M14 14h2", "M8 17h2"],
  bell: ["M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9", "M10 21h4"],
  profile: ["M20 21a8 8 0 0 0-16 0", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"],
  help: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z", "M9.5 9a2.6 2.6 0 1 1 4.5 1.8c-1.2 1.1-2 1.5-2 3.2", "M12 17.5h.01"]
};

function SidebarIcon({ name }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{iconPaths[name].map((path, index) => <path key={index} d={path} />)}</svg>;
}

export default function Sidebar({ path }) {
  return <aside className="portal-sidebar">
    <label>WORKSPACE</label>
    <nav aria-label="Main navigation">
      {items.map(([href, name, icon]) => {
        const active = path === href || href === "/dashboard" && path === "/";
        return <a key={href} href={href} data-app-link aria-label={name} title={name} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
          <i aria-hidden="true"><SidebarIcon name={icon} /></i><span>{name}</span>
        </a>;
      })}
    </nav>
    <div className="portal-sidebar__foot"><span>ProJenius</span><small>Version 1.0</small></div>
  </aside>;
}
