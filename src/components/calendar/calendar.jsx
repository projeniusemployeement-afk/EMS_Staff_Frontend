import { useEffect, useMemo, useRef, useState } from "react";
import "./calendar.css";
import { localDateKey } from "../../dateTime.js";

const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const categoryName = item => item.category === "Other" ? item.customCategory || "Other" : item.category || "Company";
const safeClassName = value => String(value || "other").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "other";

function attendanceTone(status) {
  const value = String(status || "").trim().toLowerCase();
  if (value === "grace time") return "grace";
  if (value === "delayed") return "delayed";
  if (value === "present") return "present";
  if (value === "absent") return "absent";
  if (value === "leave") return "leave";
  if (value === "permission") return "permission";
  return "other";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(date);
}

function formatTime(value) {
  if (!value) return "";
  const match = String(value).match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return value;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? "PM" : "AM"}`;
}

function entryDetails(entry) {
  if (entry.type === "attendance") {
    const item = entry.item;
    return {
      title: "Attendance details",
      kind: item.status || "Attendance",
      details: [
        ["Date", formatDate(entry.date)],
        ["Status", item.status || "—"],
        ["Check-in", item.checkin || "Not recorded"],
        ["Check-out", item.checkout || "Not recorded"],
        ...(item.workingHours ? [["Working hours", item.workingHours]] : []),
        ...(item.source ? [["Recorded by", item.source.replaceAll("_", " ")]] : []),
        ...(item.locationAddress ? [["Location", item.locationAddress]] : [])
      ]
    };
  }
  if (entry.type === "leave") {
    const item = entry.item;
    const permission = /permission/i.test(String(item.type || ""));
    return {
      title: permission ? "Permission details" : "Leave details",
      kind: permission ? "Permission" : item.type || "Leave",
      details: [
        ["Date range", item.start === item.end ? formatDate(item.start) : `${formatDate(item.start)} – ${formatDate(item.end)}`],
        [permission ? "Permission type" : "Leave type", item.type || "—"],
        ["Status", item.status || "—"],
        ...(item.reason ? [["Reason", item.reason]] : []),
        ...(item.submitted ? [["Submitted", formatDate(String(item.submitted).slice(0, 10))]] : [])
      ]
    };
  }
  const item = entry.item;
  const category = categoryName(item);
  const time = item.allDay ? "All day" : [formatTime(item.startTime), formatTime(item.endTime)].filter(Boolean).join(" – ") || "Time not specified";
  return {
    title: item.title || "Calendar event",
    kind: category,
    description: typeof item.description === "string" && item.description.trim() ? item.description : "",
    details: [
      ["Date", item.startDate === item.endDate ? formatDate(item.startDate) : `${formatDate(item.startDate)} – ${formatDate(item.endDate)}`],
      ["Time", time],
      ["Category", category],
      ...(item.audience ? [["Audience", item.audience === "Other" ? item.customAudience || item.audience : item.audience]] : []),
      ["Published status", item.status || "Published"]
    ]
  };
}

export default function Calendar({ records = [], leaveRequests = [], events = [] }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [categoryFilter, setCategoryFilter] = useState("All Events");
  const [selectedEntry, setSelectedEntry] = useState(null);
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const monthStart = `${year}-${String(monthIndex + 1).padStart(2, "0")}-01`;
  const monthEnd = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(days).padStart(2, "0")}`;
  const offset = new Date(year, monthIndex, 1).getDay();
  const today = localDateKey(new Date());
  const currentYear = new Date().getFullYear();
  const yearStart = Math.min(currentYear - 50, year);
  const yearEnd = Math.max(currentYear + 50, year);
  const years = Array.from({ length: yearEnd - yearStart + 1 }, (_, index) => yearStart + index);

  useEffect(() => {
    if (!selectedEntry) return undefined;
    const dialog = dialogRef.current;
    const focusable = () => [...(dialog?.querySelectorAll("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])") || [])].filter(element => element.getClientRects().length > 0);
    dialog?.focus();
    const keepDialogFocus = event => {
      if (event.key === "Escape") {
        setSelectedEntry(null);
        return;
      }
      if (event.key !== "Tab") return;
      const elements = focusable();
      if (!elements.length) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const first = elements[0], last = elements[elements.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", keepDialogFocus);
    return () => {
      document.removeEventListener("keydown", keepDialogFocus);
      triggerRef.current?.focus();
    };
  }, [selectedEntry]);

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
  function openEntry(event, entry) {
    triggerRef.current = event.currentTarget;
    setSelectedEntry(entry);
  }
  const selectedDetails = selectedEntry ? entryDetails(selectedEntry) : null;

  return <section className="staff-calendar">
    <header className="portal-page-heading"><span className="portal-eyebrow">PLAN AHEAD</span><h1>Calendar</h1><p>View published events, attendance records, and submitted leave dates.</p></header>
    <article className="portal-card calendar-card">
      <div className="calendar-toolbar">
        <button type="button" className="calendar-nav-button" onClick={() => change(-1)} aria-label="Previous month">‹</button>
        <h2>{monthNames[monthIndex]} {year}</h2>
        <button type="button" className="calendar-nav-button" onClick={() => change(1)} aria-label="Next month">›</button>
        <label>Month<select aria-label="Calendar month" value={monthIndex} onChange={event => selectMonthYear(year, Number(event.target.value))}>{monthNames.map((name, index) => <option value={index} key={name}>{name}</option>)}</select></label>
        <label>Year<select aria-label="Calendar year" value={year} onChange={event => selectMonthYear(Number(event.target.value), monthIndex)}>{years.map(value => <option value={value} key={value}>{value}</option>)}</select></label>
        <button type="button" className="calendar-today" onClick={() => setMonth(new Date(currentYear, new Date().getMonth(), 1))}>Current month</button>
      </div>
      <div className="calendar-event-filters" role="group" aria-label="Filter events by category">{[["All Events", "All Events"], ["Company Events", "Company"], ["Holidays", "Holiday"], ["Meetings", "Meeting"]].map(([label, category]) => <button type="button" key={category} aria-pressed={categoryFilter === category} className={categoryFilter === category ? "is-active" : ""} onClick={() => setCategoryFilter(category)}>{label}</button>)}</div>
      <div className="calendar-grid">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <b key={day}>{day}</b>)}{cells.map((day, index) => {
        const key = day ? `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : "";
        const record = indexed.attendance.get(key);
        const leaves = indexed.leaves.get(key) || [];
        const dayEvents = indexed.calendar.get(key) || [];
        return <div key={`${key || "blank"}-${index}`} className={`calendar-day${day ? "" : " is-blank"}${key === today ? " is-today" : ""}`}><span className="calendar-day-number">{day || ""}</span>
          {record && <button type="button" className={`calendar-entry calendar-attendance calendar-attendance--${attendanceTone(record.status)}`} title={`${record.status} · ${record.checkin || "No check-in"}`} aria-label={`${formatDate(key)} attendance, ${record.status}`} onClick={event => openEntry(event, { type: "attendance", item: record, date: key })}><span className="calendar-entry-label">{record.status}</span><span className="calendar-entry-short" aria-hidden="true">{attendanceTone(record.status) === "present" ? "P" : attendanceTone(record.status) === "absent" ? "A" : attendanceTone(record.status) === "leave" ? "L" : attendanceTone(record.status) === "permission" ? "Pm" : attendanceTone(record.status) === "grace" ? "G" : attendanceTone(record.status) === "delayed" ? "D" : "•"}</span></button>}
          {leaves.map(leave => {
            const permission = /permission/i.test(String(leave.type || ""));
            return <button type="button" key={leave.id || `${leave.start}-${leave.end}`} className={`calendar-entry ${permission ? "calendar-permission" : "calendar-leave"}`} title={`${leave.type} · ${leave.status}`} aria-label={`${formatDate(key)} ${permission ? "permission" : "leave"}, ${leave.type}, ${leave.status}`} onClick={event => openEntry(event, { type: "leave", item: leave, date: key })}><span className="calendar-entry-label">{leave.type} · {leave.status}</span><span className="calendar-entry-short" aria-hidden="true">{permission ? "Pm" : "L"}</span></button>;
          })}
          {dayEvents.map(event => <button type="button" key={event.id} className={`calendar-entry calendar-event calendar-event--${safeClassName(categoryName(event))}`} title={`${categoryName(event)} · ${event.title}`} aria-label={`${formatDate(key)} event, ${categoryName(event)}, ${event.title}`} onClick={eventTarget => openEntry(eventTarget, { type: "event", item: event, date: key })}><span className="calendar-entry-label"><b>{categoryName(event)}:</b> {event.title}</span><span className="calendar-entry-short" aria-hidden="true">{categoryName(event).slice(0, 1).toUpperCase()}</span></button>)}
        </div>;
      })}</div>
      <div className="calendar-legend" aria-label="Calendar status legend"><span><i className="attendance-dot" />Present / attendance</span><span><i className="absent-dot" />Absent</span><span><i className="leave-dot" />Leave</span><span><i className="permission-dot" />Permission</span><span><i className="grace-dot" />Grace time</span><span><i className="delayed-dot" />Delayed</span><span><i className="company-dot" />Company event</span><span><i className="holiday-dot" />Holiday</span><span><i className="meeting-dot" />Meeting</span><span><i className="today-dot" />Today</span></div>
      {!visibleEvents.some(event => event.startDate <= monthEnd && event.endDate >= monthStart) && <p className="calendar-empty" role="status">No published events match this category for {monthNames[monthIndex]} {year}.</p>}
    </article><p className="portal-disclaimer">Leave dates show submitted requests and do not indicate approval.</p>
    {selectedDetails && <div className="calendar-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedEntry(null); }}><section ref={dialogRef} className="calendar-details-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-details-title" tabIndex={-1}><header><div><span className="calendar-details-kind">{selectedDetails.kind}</span><h2 id="calendar-details-title">{selectedDetails.title}</h2></div><button type="button" className="calendar-details-close" aria-label="Close event details" onClick={() => setSelectedEntry(null)}>×</button></header><dl>{selectedDetails.details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{selectedDetails.description && <section className="calendar-event-description"><h3>Description</h3><p>{selectedDetails.description}</p></section>}<footer><button type="button" className="portal-button-secondary" onClick={() => setSelectedEntry(null)}>Close</button></footer></section></div>}
  </section>;
}
