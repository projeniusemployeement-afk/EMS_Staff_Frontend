import { useEffect, useState } from "react";
import { staffApi } from "../api.js";
import { localMonthKey } from "../dateTime.js";
import "./AttendanceSummaryPage.css";

const showConfigured = value => value == null ? "Not Configured" : value;
function shiftMonth(month, offset) {
  const [year, monthNumber] = String(month).split("-").map(Number);
  if (!Number.isInteger(year) || !Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12) return month;
  const index = year * 12 + monthNumber - 1 + offset;
  return `${Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, "0")}`;
}
function formatMonth(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, monthNumber - 1, 1, 12)));
}

export default function AttendanceSummaryPage() {
  const [month, setMonth] = useState(localMonthKey);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    let active = true;
    setData(null);
    setSelected(null);
    setError("");
    staffApi.request(`/attendance/monthly?month=${encodeURIComponent(month)}`)
      .then(value => { if (active) { setData(value && typeof value === "object" ? value : null); setError(""); } })
      .catch(reason => { if (active) { setData(null); setError(reason.message || "Monthly attendance could not be loaded."); } });
    return () => { active = false; };
  }, [month]);
  const summary = data?.summary;
  const rows = Array.isArray(data?.records) ? data.records.filter(row => row && typeof row === "object") : [];
  const cards = summary ? [["Working days", showConfigured(data?.companyWorkingDays)], ["Present days", summary.presentDays ?? 0], ["Approved leave", showConfigured(summary.approvedLeaveDays)], ["Absent days", summary.absentDays ?? 0], ["Delayed entries", summary.delayedEntries ?? 0], ["Late-entry deduction", `${summary.lateEntryDeduction ?? 0} day(s)`], ["Attendance percentage", summary.attendancePercentage == null ? "Not Configured" : `${summary.attendancePercentage}%`]] : [];
  return <section className="staff-monthly-attendance">
    <header className="portal-page-heading"><span className="portal-eyebrow">YOUR ATTENDANCE RECORD</span><h1>My Attendance Summary</h1><p>Monthly attendance, leave, absence and delay summary.</p></header>
    <div className="staff-monthly-toolbar"><div className="staff-monthly-month-label"><button type="button" aria-label="Previous month" onClick={() => setMonth(current => shiftMonth(current, -1))}>‹</button><h2>{formatMonth(month)}</h2><button type="button" aria-label="Next month" onClick={() => setMonth(current => shiftMonth(current, 1))}>›</button></div><label>Month <input type="month" value={month} onChange={event => { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) setMonth(event.target.value); }} /></label></div>
    {error && <p className="staff-monthly-error" role="alert">{error}</p>}
    {data && !data.configured && <p className="staff-monthly-unconfigured" role="status">Working days are not configured for {formatMonth(month)}. Attendance percentage and working-day-based leave totals are unavailable.</p>}
    {!data && !error && <p className="staff-monthly-loading" role="status">Loading attendance for {formatMonth(month)}…</p>}
    {summary && <><div className="staff-monthly-kpis">{cards.map(([label, value]) => <article key={label}><small>{label}</small><b>{value}</b></article>)}</div>
      <article className="portal-card staff-monthly-calendar-card"><h2>{formatMonth(month)} calendar</h2><p>Choose a date for its details. Deductions are calculated separately from absences.</p><div className="staff-monthly-weekdays" aria-hidden="true">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <b key={day}>{day}</b>)}</div><div className="staff-monthly-calendar">{rows.map(row => <button type="button" key={row.date} className={`staff-monthly-day status-${String(row.status || "unknown").toLowerCase().replaceAll(" ", "-")}${selected?.date === row.date ? " is-selected" : ""}`} onClick={() => setSelected(row)} title={`${row.date}: ${row.status || "Unknown"}`} aria-pressed={selected?.date === row.date}><small>{String(row.day || "").slice(0, 3)}</small><b>{Number(String(row.date || "").slice(-2))}</b><span>{row.status || "Unknown"}</span></button>)}</div><div className="staff-monthly-legend">{["Present", "Delayed", "Approved Leave", "Absent", "Holiday", "Non-working day"].map(status => <span key={status} className={`status-${status.toLowerCase().replaceAll(" ", "-")}`}>{status}</span>)}</div></article>
      <article className="portal-card staff-monthly-delays"><h2>Late-entry summary</h2><p>{summary.delayedEntries ?? 0} delayed entries this month · {summary.lateEntryDeduction ?? 0} day(s) deduction</p>{rows.filter(row => row.status === "Delayed").map(row => <div key={row.date}><span>{row.date} · {row.day}</span><b>{row.checkIn || "—"}</b></div>)}{!summary.delayedEntries && <small>No delayed check-ins this month.</small>}</article>
    </>}
    {selected && <div className="staff-monthly-overlay" onClick={() => setSelected(null)} role="presentation"><section className="portal-card staff-monthly-detail" role="dialog" aria-modal="true" aria-label="Attendance day details" onClick={event => event.stopPropagation()}><button type="button" onClick={() => setSelected(null)}>Close</button><h2>{selected.date} · {selected.day}</h2><p>Status: {selected.status}</p><p>Check-in: {selected.checkIn || "—"}</p><p>Check-out: {selected.checkOut || "—"}</p><p>Delay: {selected.delay ? "Yes" : "No"}</p></section></div>}
  </section>;
}
