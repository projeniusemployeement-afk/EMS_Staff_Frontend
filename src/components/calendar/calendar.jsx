import { useEffect, useMemo, useState } from "react";
import "./calendar.css";
import { localDateKey } from "../../dateTime.js";

const categoryName = item => item.category === "Other" ? item.customCategory || "Other" : item.category || "Company";
export default function Calendar({ records = [], leaveRequests = [], events = [] }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [yearInput, setYearInput] = useState(String(new Date().getFullYear()));
  const [categoryFilter, setCategoryFilter] = useState("All Events");
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const monthStart = `${year}-${String(monthIndex + 1).padStart(2, "0")}-01`;
  const monthEnd = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(days).padStart(2, "0")}`;
  const offset = new Date(year, monthIndex, 1).getDay();
  const today = localDateKey(new Date());
  useEffect(() => setYearInput(String(year)), [year]);
  const visibleEvents = useMemo(() => events.filter(item => item.status === "Published" && (categoryFilter === "All Events" || categoryName(item) === categoryFilter)), [events, categoryFilter]);
  const indexed = useMemo(() => {
    const attendance = new Map(records.map(item => [item.date, item]));
    const leaves = new Map();
    for (const leave of leaveRequests) {
      if (["Rejected", "Cancelled"].includes(leave.status)) continue;
      const start = new Date(`${leave.start}T12:00:00`), end = new Date(`${leave.end}T12:00:00`);
      for (const cursor = start; cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
        const key = localDateKey(cursor);
        if (!leaves.has(key)) leaves.set(key, []);
        leaves.get(key).push(leave);
      }
    }
    const calendar = new Map();
    for (const event of visibleEvents) {
      const start = new Date(`${event.startDate}T12:00:00`), end = new Date(`${event.endDate}T12:00:00`);
      for (const cursor = start; cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
        const key = localDateKey(cursor);
        if (!calendar.has(key)) calendar.set(key, []);
        calendar.get(key).push(event);
      }
    }
    return { attendance, leaves, calendar };
  }, [records, leaveRequests, visibleEvents]);
  const cells = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, index) => index + 1)];
  function change(amount) { setMonth(new Date(year, monthIndex + amount, 1)); }
  function selectMonthYear(nextYear, nextMonth) { setMonth(new Date(nextYear, nextMonth, 1)); }
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return <section className="staff-calendar">
    <header className="portal-page-heading"><span className="portal-eyebrow">PLAN AHEAD</span><h1>Calendar</h1><p>View published events, attendance records, and submitted leave dates.</p></header>
    <article className="portal-card calendar-card">
      <div className="calendar-toolbar"><button type="button" onClick={() => change(-1)} aria-label="Previous month">‹</button><h2>{monthNames[monthIndex]} {year}</h2><button type="button" onClick={() => change(1)} aria-label="Next month">›</button><label>Month<select aria-label="Calendar month" value={monthIndex} onChange={event => selectMonthYear(year, Number(event.target.value))}>{monthNames.map((name, index) => <option value={index} key={name}>{name}</option>)}</select></label><label>Year<input aria-label="Calendar year" type="number" min="1900" max="9999" value={yearInput} onChange={event => { setYearInput(event.target.value); const value = Number(event.target.value); if (event.target.value.length === 4 && value >= 1900 && value <= 9999) selectMonthYear(value, monthIndex); }} /></label><button type="button" className="calendar-today" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Current month</button></div>
      <div className="calendar-event-filters" role="group" aria-label="Filter events by category">{[["All Events", "All Events"], ["Company Events", "Company"], ["Holidays", "Holiday"], ["Meetings", "Meeting"]].map(([label, category]) => <button type="button" key={category} aria-pressed={categoryFilter === category} className={categoryFilter === category ? "is-active" : ""} onClick={() => setCategoryFilter(category)}>{label}</button>)}</div>
      <div className="calendar-grid">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <b key={day}>{day}</b>)}{cells.map((day, index) => {
        const key = day ? `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : "";
        const record = indexed.attendance.get(key);
        const leaves = indexed.leaves.get(key) || [];
        const dayEvents = indexed.calendar.get(key) || [];
        return <div key={`${key || "blank"}-${index}`} className={`calendar-day${day ? "" : " is-blank"}${key === today ? " is-today" : ""}`}><span>{day || ""}</span>
          {record && <small className="calendar-attendance" title={`${record.status} · ${record.checkin}`}>{record.status}</small>}
          {leaves.map(leave => <small key={leave.id || `${leave.start}-${leave.end}`} className="calendar-leave" title={`${leave.type} · ${leave.status}`}>{leave.type}</small>)}
          {dayEvents.map(event => <small key={event.id} className={`calendar-event calendar-event--${categoryName(event).toLowerCase()}`} title={`${categoryName(event)} · ${event.title}`}><b>{categoryName(event)}:</b> {event.title}</small>)}
        </div>;
      })}</div>
      <div className="calendar-legend"><span><i className="attendance-dot" />Attendance record</span><span><i className="leave-dot" />Submitted leave</span><span className="legend-company">■ Company</span><span className="legend-holiday">■ Holiday</span><span className="legend-meeting">■ Meeting</span><span><i className="today-dot" />Today</span></div>
      {!visibleEvents.some(event => event.startDate <= monthEnd && event.endDate >= monthStart) && <p className="calendar-empty" role="status">No published events match this category for {monthNames[monthIndex]} {year}.</p>}
    </article><p className="portal-disclaimer">Leave dates show submitted requests and do not indicate approval.</p>
  </section>;
}
