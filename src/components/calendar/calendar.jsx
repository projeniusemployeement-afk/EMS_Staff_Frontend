import { useState } from "react";
import "./calendar.css";
import { localDateKey } from "../../dateTime.js";

export default function Calendar({ records = [], leaveRequests = [], events = [] }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const offset = new Date(year, monthIndex, 1).getDay();
  const today = localDateKey(new Date());
  const cells = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, index) => index + 1)];
  function change(amount) { setMonth(new Date(year, monthIndex + amount, 1)); }
  return <section className="staff-calendar">
    <header className="portal-page-heading"><span className="portal-eyebrow">PLAN AHEAD</span><h1>Calendar</h1><p>View published events, attendance records, and submitted leave dates.</p></header>
    <article className="portal-card calendar-card">
      <div className="calendar-toolbar"><button type="button" onClick={() => change(-1)} aria-label="Previous month">‹</button><h2>{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2><button type="button" onClick={() => change(1)} aria-label="Next month">›</button><button type="button" className="calendar-today" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Current month</button></div>
      <div className="calendar-grid">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <b key={day}>{day}</b>)}{cells.map((day, index) => {
        const key = day ? `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : "";
        const record = records.find(item => item.date === key);
        const leaves = leaveRequests.filter(item => item.start <= key && item.end >= key && !["Rejected", "Cancelled"].includes(item.status));
        const dayEvents = events.filter(item => item.status === "Published" && item.startDate <= key && item.endDate >= key);
        return <div key={`${key || "blank"}-${index}`} className={`calendar-day${day ? "" : " is-blank"}${key === today ? " is-today" : ""}`}><span>{day || ""}</span>
          {record && <small className="calendar-attendance" title={`${record.status} · ${record.checkin}`}>{record.status}</small>}
          {leaves.map(leave => <small key={leave.id || `${leave.start}-${leave.end}`} className="calendar-leave" title={`${leave.type} · ${leave.status}`}>{leave.type}</small>)}
          {dayEvents.map(event => <small key={event.id} className="calendar-attendance" title={event.title}>{event.title}</small>)}
        </div>;
      })}</div>
      <div className="calendar-legend"><span><i className="attendance-dot" />Attendance record or event</span><span><i className="leave-dot" />Submitted leave</span><span><i className="today-dot" />Today</span></div>
      {events.length === 0 && <p className="calendar-empty" role="status">No published events are available for your audience yet.</p>}
    </article><p className="portal-disclaimer">Leave dates show submitted requests and do not indicate approval.</p>
  </section>;
}
