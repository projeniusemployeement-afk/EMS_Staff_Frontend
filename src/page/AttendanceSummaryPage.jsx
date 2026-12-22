import { useEffect, useState } from "react";
import { staffApi, getStaffAttendancePhoto } from "../api.js";
import { localMonthKey } from "../dateTime.js";
import "./AttendanceSummaryPage.css";

const showConfigured = value => value == null ? "Not Configured" : value;
function shiftMonth(month, offset) {
  const [year, monthNumber] = String(month).split("-").map(Number);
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
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const currentMonth = localMonthKey();
  const years = Array.from({ length: 11 }, (_, index) => String(Number(currentMonth.slice(0, 4)) - 5 + index));
  useEffect(() => { let active = true; setData(null); setSelected(null); setError(""); staffApi.request(`/attendance/monthly?month=${encodeURIComponent(month)}`).then(value => { if (active) setData(value && typeof value === "object" ? value : null); }).catch(reason => { if (active) { setData(null); setError(reason.message || "Monthly attendance could not be loaded."); } }); return () => { active = false; }; }, [month]);
  useEffect(() => () => { if (photo?.url) URL.revokeObjectURL(photo.url); }, [photo]);
  const summary = data?.summary;
  const rows = Array.isArray(data?.records) ? data.records.filter(row => row && typeof row === "object") : [];
  const cards = summary ? [["Working days", showConfigured(data?.companyWorkingDays)], ["Present days", summary.presentDays ?? 0], ["Approved leave", showConfigured(summary.approvedLeaveDays)], ["Absent days", summary.absentDays ?? 0], ["Delayed entries", summary.delayedEntries ?? 0], ["Late-entry deduction", `${summary.lateEntryDeduction ?? 0} day(s)`], ["Attendance percentage", summary.attendancePercentage == null ? "Not Configured" : `${summary.attendancePercentage}%`]] : [];
  async function showPhoto(row) { setPhotoError(""); try { const url = await getStaffAttendancePhoto(row.attendanceId); setPhoto({ url, date: row.date }); } catch (reason) { setPhotoError(reason.message || "Attendance photo could not be loaded."); } }
  return <section className="staff-monthly-attendance">
    <header className="portal-page-heading"><span className="portal-eyebrow">YOUR ATTENDANCE RECORD</span><h1>My Attendance Summary</h1><p>Monthly attendance, leave, absence and delay summary.</p></header>
    <div className="staff-monthly-toolbar"><div className="staff-monthly-month-label"><button type="button" aria-label="Previous month" onClick={() => setMonth(value => shiftMonth(value, -1))}>‹</button><h2>{formatMonth(month)}</h2><button type="button" aria-label="Next month" onClick={() => setMonth(value => shiftMonth(value, 1))}>›</button></div><div className="staff-monthly-selectors"><label>Month<select aria-label="Select attendance month" value={month.slice(5)} onChange={event => setMonth(`${month.slice(0, 4)}-${event.target.value}`)}>{Array.from({ length: 12 }, (_, index) => <option key={index} value={String(index + 1).padStart(2, "0")}>{new Date(2000, index, 1).toLocaleDateString("en-US", { month: "long" })}</option>)}</select></label><label>Year<select aria-label="Select attendance year" value={month.slice(0, 4)} onChange={event => setMonth(`${event.target.value}-${month.slice(5)}`)}>{years.map(value => <option key={value}>{value}</option>)}</select></label><button type="button" onClick={() => setMonth(currentMonth)}>Current month</button></div></div>
    {error && <p className="staff-monthly-error" role="alert">{error}</p>}{data && !data.configured && <p className="staff-monthly-unconfigured" role="status">Working days are not configured for {formatMonth(month)}. Attendance percentage and working-day-based leave totals are unavailable.</p>}{!data && !error && <p className="staff-monthly-loading" role="status">Loading attendance for {formatMonth(month)}…</p>}
    {summary && <><div className="staff-monthly-kpis">{cards.map(([label, value]) => <article key={label}><small>{label}</small><b>{value}</b></article>)}</div>
      <article className="portal-card staff-monthly-calendar-card"><h2>{formatMonth(month)} calendar</h2><p>Choose a date for its details. Deductions are calculated separately from absences.</p><div className="staff-monthly-weekdays" aria-hidden="true">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <b key={day}>{day}</b>)}</div><div className="staff-monthly-calendar">{rows.map(row => <button type="button" key={row.date} className={`staff-monthly-day status-${String(row.status || "unknown").toLowerCase().replaceAll(" ", "-")}${selected?.date === row.date ? " is-selected" : ""}`} onClick={() => setSelected(row)} title={`${row.date}: ${row.status || "Unknown"}`} aria-pressed={selected?.date === row.date}><small>{String(row.day || "").slice(0, 3)}</small><b>{Number(String(row.date || "").slice(-2))}</b><span>{row.status || "Unknown"}</span></button>)}</div><div className="staff-monthly-legend">{["Present", "Grace Time", "Delayed", "Permission", "Approved Leave", "Absent", "Holiday", "Non-working day"].map(status => <span key={status} className={`status-${status.toLowerCase().replaceAll(" ", "-")}`}>{status}</span>)}</div></article>
      <article className="portal-card staff-monthly-delays"><h2>Late-entry summary</h2><p>{summary.delayedEntries ?? 0} delayed entries this month · {summary.lateEntryDeduction ?? 0} day(s) deduction</p>{rows.filter(row => row.status === "Delayed").map(row => <div key={row.date}><span>{row.date} · {row.day}</span><b>{row.checkIn || "—"}</b></div>)}{!summary.delayedEntries && <small>No delayed check-ins this month.</small>}</article></>}
    {selected && <div className="staff-monthly-overlay" onClick={() => setSelected(null)} role="presentation"><section className="portal-card staff-monthly-detail" role="dialog" aria-modal="true" aria-label="Attendance day details" onClick={event => event.stopPropagation()}><button type="button" onClick={() => setSelected(null)}>Close</button><h2>{selected.date} · {selected.day}</h2><p>Status: {selected.status}</p><p>Check-in: {selected.checkIn || "—"}</p><p>Check-out: {selected.checkOut || "—"}</p><p>Delay: {selected.delay ? "Yes" : "No"}</p>{selected.location?.address && <p>Location: {selected.location.address}</p>}{selected.location && <p>GPS: {selected.location.latitude}, {selected.location.longitude}</p>}{selected.hasPhoto && <button type="button" onClick={() => showPhoto(selected)}>View check-in photo</button>}</section></div>}
    {photoError && <p role="alert" className="staff-monthly-error">{photoError}</p>}{photo && <div className="staff-monthly-overlay" role="presentation" onClick={() => setPhoto(null)}><section className="portal-card staff-monthly-detail" role="dialog" aria-modal="true" aria-label="Attendance check-in photo" onClick={event => event.stopPropagation()}><button type="button" onClick={() => setPhoto(null)}>Close</button><h2>Check-in photo · {photo.date}</h2><img className="staff-monthly-photo" src={photo.url} alt={`Attendance check-in for ${photo.date}`} /></section></div>}
  </section>;
}
