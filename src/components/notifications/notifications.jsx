import { useState } from "react";
import "./notifications.css";

const categoryLabels = { leave: "Leave", calendar: "Calendar", attendance: "Attendance", employee: "Employee update", work_suggestion: "Work report", system: "System" };

export default function Notifications({ notifications: list = [], markNotificationRead, markAllNotificationsRead, deleteNotification, deleteAllNotifications }) {
  const [message, setMessage] = useState("");
  const [deletingAll, setDeletingAll] = useState(false);
  const unreadCount = list.filter(item => !item.read).length;
  async function confirmDeleteAll() {
    if (!list.length || !window.confirm(`Delete all ${list.length} notifications for your account? This cannot be undone.`)) return;
    setDeletingAll(true); setMessage("");
    const result = await deleteAllNotifications?.();
    setDeletingAll(false);
    setMessage(result?.ok ? `${result.deleted} notification${result.deleted === 1 ? "" : "s"} deleted.` : result?.message || "Notifications could not be deleted. Please try again.");
  }
  return <section className="staff-notifications">
    <header className="portal-page-heading"><span className="portal-eyebrow">YOUR UPDATES</span><h1>Notifications</h1><p>Stay up to date with updates for your account.</p></header>
    <article className="portal-card notification-card">
      <div className="notification-toolbar"><div><h2>All notifications</h2><p>{unreadCount ? `${unreadCount} unread` : "You’re all caught up"}</p></div><div className="notification-toolbar-actions"><button type="button" disabled={!unreadCount} onClick={markAllNotificationsRead}>Mark all as read</button><button type="button" className="notification-delete-all" disabled={!list.length || deletingAll} onClick={confirmDeleteAll}>{deletingAll ? "Deleting…" : "Delete all"}</button></div></div>
      {message && <p className="notification-feedback" role="status">{message}</p>}
      {list.length ? <div className="notification-list">{list.map(item => <article key={item.id} className={`notification-row${item.read ? " is-read" : " is-unread"}`}>
        <i aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg></i>
        <div className="notification-copy"><div className="notification-meta"><span className="notification-category">{categoryLabels[item.kind] || "Notification"}</span><time dateTime={item.time}>{item.time ? new Date(item.time).toLocaleString() : ""}</time>{!item.read && <b className="notification-unread-label">Unread</b>}</div><h3>{item.title}</h3><p>{item.body}</p>
          {item.kind === "work_suggestion" && <a href="/daily-work-report" data-app-link onClick={() => { if (!item.read) markNotificationRead?.(item.id); }}>Open Daily Work Report</a>}
        </div>
        <div className="notification-actions">{!item.read && <button type="button" onClick={() => markNotificationRead?.(item.id)}>Mark read</button>}<button type="button" className="notification-delete" aria-label={`Delete ${item.title}`} onClick={() => { if (window.confirm(`Delete notification “${item.title}”?`)) deleteNotification?.(item.id); }}>Delete</button></div>
      </article>)}</div> : <div className="notification-empty"><span aria-hidden="true">✓</span><h3>No notifications yet</h3><p>Updates for your account will appear here.</p></div>}
    </article>
    <p className="portal-disclaimer">Notifications are synchronized through your signed-in account.</p>
  </section>;
}
