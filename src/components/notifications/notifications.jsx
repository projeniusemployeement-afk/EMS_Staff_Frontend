import { useState } from "react";
import "./notifications.css";

const categoryLabels = { leave: "Leave", calendar: "Calendar", attendance: "Attendance", employee: "Employee update", work_suggestion: "Work report", support: "Support request", system: "System" };

const iconPaths = { leave: <><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/></>, calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>, attendance: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>, employee: <><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 6a3 3 0 0 1 0 5M18 15c2 .7 3 2.5 3 5"/></>, work_suggestion: <><path d="M7 3h10l4 4v14H7z"/><path d="M16 3v5h5M10 12h7M10 16h7M3 7v14"/></>, support: <><path d="M4 5h16v12H9l-5 3z"/><path d="M8 9h8M8 13h5"/></>, system: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></> };
export default function Notifications({ notifications: list = [], notificationsLoading = false, notificationsError = "", onReloadNotifications, markNotificationRead, markNotificationUnread, markAllNotificationsRead, deleteNotification, deleteAllNotifications, deleteSelectedNotifications }) {
  const [message, setMessage] = useState("");
  const [deletingAll, setDeletingAll] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [deletingSelected, setDeletingSelected] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const unreadCount = list.filter(item => !item.read).length;
  const selectedCount = list.filter(item => selected.has(item.id)).length;
  function toggleSelected(id) { setSelected(current => { const next = new Set(current); next.has(id) ? next.delete(id) : next.add(id); return next; }); }
  function selectAll() { setSelected(new Set(list.map(item => item.id))); }
  function deselectAll() { setSelected(new Set()); }
  async function markAll() { if (!unreadCount || markingAll) return; setMarkingAll(true); try { await markAllNotificationsRead?.(); } finally { setMarkingAll(false); } }
  async function confirmDeleteSelected() {
    const ids = list.filter(item => selected.has(item.id)).map(item => item.id);
    if (!ids.length || deletingSelected || !window.confirm(`Delete the ${ids.length} selected notification${ids.length === 1 ? "" : "s"}? This cannot be undone.`)) return;
    setDeletingSelected(true); setMessage("");
    try {
      const result = await deleteSelectedNotifications?.(ids);
      if (result?.ok) { setSelected(new Set()); setMessage(`${result.deleted} selected notification${result.deleted === 1 ? "" : "s"} deleted.`); }
      else setMessage(result?.message || "Selected notifications could not be deleted. Please try again.");
    } finally { setDeletingSelected(false); }
  }
  async function confirmDeleteAll() {
    if (!list.length || !window.confirm(`Delete all ${list.length} notifications for your account? This cannot be undone.`)) return;
    setDeletingAll(true); setMessage("");
    try { const result = await deleteAllNotifications?.(); setMessage(result?.ok ? `${result.deleted} notification${result.deleted === 1 ? "" : "s"} deleted.` : result?.message || "Notifications could not be deleted. Please try again."); }
    catch (error) { setMessage(error.message || "Notifications could not be deleted. Please try again."); }
    finally { setDeletingAll(false); }
  }
  return <section className="staff-notifications">
    <header className="portal-page-heading notification-page-heading"><div className="notification-page-title"><span className="portal-eyebrow">YOUR UPDATES</span><h1>Notifications</h1><p>Stay updated with your workplace activities and important announcements.</p></div><div className="notification-heading-actions"><span className="staff-notification-count">{unreadCount} unread</span><button type="button" disabled={!unreadCount || markingAll || notificationsLoading} onClick={markAll}>{markingAll ? "Marking…" : "Mark all as read"}</button></div></header>
    <article className="portal-card notification-card">
      <div className="notification-toolbar"><div className="notification-toolbar-title"><h2>All notifications</h2><p>{unreadCount ? `${unreadCount} unread` : "You’re all caught up"} · {selectedCount} selected</p></div><div className="notification-toolbar-actions"><div className="notification-selection-actions"><button type="button" onClick={selectAll} disabled={!list.length || selectedCount === list.length}>Select all</button><button type="button" onClick={deselectAll} disabled={!selectedCount}>Deselect all</button></div><div className="notification-bulk-actions"><button type="button" className="notification-delete-selected" disabled={!selectedCount || deletingSelected} onClick={confirmDeleteSelected}>{deletingSelected ? "Deleting…" : `Delete selected${selectedCount ? ` (${selectedCount})` : ""}`}</button><button type="button" className="notification-delete-all" disabled={!list.length || deletingAll} onClick={confirmDeleteAll}>{deletingAll ? "Deleting…" : "Delete all"}</button></div></div></div>
      {message && <p className="notification-feedback" role="status">{message}</p>}
      {notificationsLoading ? <div className="notification-state" role="status">Loading your notifications…</div> : notificationsError ? <div className="notification-state is-error" role="alert"><p>{notificationsError}</p><button type="button" onClick={onReloadNotifications}>Try again</button></div> : list.length ? <div className="notification-list">{list.map(item => <article key={item.id} className={`notification-row${item.read ? " is-read" : " is-unread"}${selected.has(item.id) ? " is-selected" : ""}`}>
        <label className="notification-select"><input type="checkbox" checked={selected.has(item.id)} onChange={() => toggleSelected(item.id)} aria-label={`Select ${item.title}`} /></label>
        <i className={`notification-kind-icon kind-${item.kind || "system"}`} aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">{iconPaths[item.kind] || iconPaths.system}</svg></i>
        <div className="notification-copy"><h3>{item.title}</h3><p>{item.body}</p><div className="notification-meta"><span className="notification-category">{categoryLabels[item.kind] || "Notification"}</span>{(item.createdAt || item.time) && <time dateTime={item.createdAt || item.time}>{new Date(item.createdAt || item.time).toLocaleString()}</time>}</div>
          {item.actionUrl && <a href={item.actionUrl} data-app-link onClick={() => { if (!item.read) markNotificationRead?.(item.id); }}>Open {item.kind === "calendar" ? "calendar" : item.kind === "support" ? "support request" : "update"}</a>}
          {!item.actionUrl && item.kind === "work_suggestion" && <a href="/daily-work-report" data-app-link onClick={() => { if (!item.read) markNotificationRead?.(item.id); }}>Open Daily Work Report</a>}
        </div>
        <div className="notification-primary-actions"><span className={item.read ? "notification-read-label" : "notification-unread-label"}>{item.read ? "Read" : "Unread"}</span>{item.actionUrl ? <a className="notification-open" href={item.actionUrl} data-app-link onClick={() => { if (!item.read) markNotificationRead?.(item.id); }}>Open</a> : item.kind === "work_suggestion" ? <a className="notification-open" href="/daily-work-report" data-app-link onClick={() => { if (!item.read) markNotificationRead?.(item.id); }}>Open</a> : null}</div>
        <div className="notification-actions">{item.read ? <button type="button" onClick={() => markNotificationUnread?.(item.id)}>Mark unread</button> : <button type="button" onClick={() => markNotificationRead?.(item.id)}>Mark read</button>}<button type="button" className="notification-delete" aria-label={`Delete ${item.title}`} onClick={() => { if (window.confirm(`Delete notification “${item.title}”?`)) deleteNotification?.(item.id); }}>Delete</button></div>
      </article>)}</div> : <div className="notification-empty"><span aria-hidden="true">✓</span><h3>No notifications yet</h3><p>Updates for your account will appear here.</p></div>}
    </article>
    <p className="portal-disclaimer">Notifications are synchronized through your signed-in account.</p>
  </section>;
}
