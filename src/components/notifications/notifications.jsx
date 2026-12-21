import { useState } from "react";
import "./notifications.css";

const categoryLabels = { leave: "Leave", calendar: "Calendar", attendance: "Attendance", employee: "Employee update", work_suggestion: "Work report", support: "Support request", system: "System" };

export default function Notifications({ notifications: list = [], markNotificationRead, markNotificationUnread, markAllNotificationsRead, deleteNotification, deleteAllNotifications, deleteSelectedNotifications }) {
  const [message, setMessage] = useState("");
  const [deletingAll, setDeletingAll] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [deletingSelected, setDeletingSelected] = useState(false);
  const unreadCount = list.filter(item => !item.read).length;
  const selectedCount = list.filter(item => selected.has(item.id)).length;
  function toggleSelected(id) { setSelected(current => { const next = new Set(current); next.has(id) ? next.delete(id) : next.add(id); return next; }); }
  function selectAll() { setSelected(new Set(list.map(item => item.id))); }
  function deselectAll() { setSelected(new Set()); }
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
    const result = await deleteAllNotifications?.();
    setDeletingAll(false);
    setMessage(result?.ok ? `${result.deleted} notification${result.deleted === 1 ? "" : "s"} deleted.` : result?.message || "Notifications could not be deleted. Please try again.");
  }
  return <section className="staff-notifications">
    <header className="portal-page-heading"><span className="portal-eyebrow">YOUR UPDATES</span><h1>Notifications</h1><p>Stay updated with your workplace activities and important announcements.</p><span className="staff-notification-count">{unreadCount} unread notification{unreadCount === 1 ? "" : "s"}</span></header>
    <article className="portal-card notification-card">
      <div className="notification-toolbar"><div><h2>All notifications</h2><p>{unreadCount ? `${unreadCount} unread` : "You’re all caught up"} · {selectedCount} selected</p></div><div className="notification-toolbar-actions"><button type="button" onClick={selectAll} disabled={!list.length || selectedCount === list.length}>Select all</button><button type="button" onClick={deselectAll} disabled={!selectedCount}>Deselect all</button><button type="button" className="notification-delete-all" disabled={!selectedCount || deletingSelected} onClick={confirmDeleteSelected}>{deletingSelected ? "Deleting…" : `Delete selected${selectedCount ? ` (${selectedCount})` : ""}`}</button><button type="button" disabled={!unreadCount} onClick={markAllNotificationsRead}>Mark all as read</button><button type="button" className="notification-delete-all" disabled={!list.length || deletingAll} onClick={confirmDeleteAll}>{deletingAll ? "Deleting…" : "Delete all"}</button></div></div>
      {message && <p className="notification-feedback" role="status">{message}</p>}
      {list.length ? <div className="notification-list">{list.map(item => <article key={item.id} className={`notification-row${item.read ? " is-read" : " is-unread"}${selected.has(item.id) ? " is-selected" : ""}`}>
        <label className="notification-select"><input type="checkbox" checked={selected.has(item.id)} onChange={() => toggleSelected(item.id)} aria-label={`Select ${item.title}`} /></label>
        <i aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg></i>
        <div className="notification-copy"><div className="notification-meta"><span className="notification-category">{categoryLabels[item.kind] || "Notification"}</span><time dateTime={item.time}>{item.time ? new Date(item.time).toLocaleString() : ""}</time>{!item.read && <b className="notification-unread-label">Unread</b>}</div><h3>{item.title}</h3><p>{item.body}</p>
          {item.actionUrl && <a href={item.actionUrl} data-app-link onClick={() => { if (!item.read) markNotificationRead?.(item.id); }}>Open {item.kind === "calendar" ? "calendar" : "update"}</a>}
          {!item.actionUrl && item.kind === "work_suggestion" && <a href="/daily-work-report" data-app-link onClick={() => { if (!item.read) markNotificationRead?.(item.id); }}>Open Daily Work Report</a>}
        </div>
        <div className="notification-actions">{item.read ? <button type="button" onClick={() => markNotificationUnread?.(item.id)}>Mark unread</button> : <button type="button" onClick={() => markNotificationRead?.(item.id)}>Mark read</button>}<button type="button" className="notification-delete" aria-label={`Delete ${item.title}`} onClick={() => { if (window.confirm(`Delete notification “${item.title}”?`)) deleteNotification?.(item.id); }}>Delete</button></div>
      </article>)}</div> : <div className="notification-empty"><span aria-hidden="true">✓</span><h3>No notifications yet</h3><p>Updates for your account will appear here.</p></div>}
    </article>
    <p className="portal-disclaimer">Notifications are synchronized through your signed-in account.</p>
  </section>;
}
