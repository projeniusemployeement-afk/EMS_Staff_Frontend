import { useEffect, useMemo, useState } from "react";
import "./attendance.css";
import { localDateKey, localMonthKey } from "../../dateTime.js";
import { getStaffAttendancePhoto, staffApi } from "../../api.js";
const STAFF_PAGE_SIZE = 10;

function AttendanceActivityPagination({ page, pageCount, totalItems, onPageChange }) {
  if (totalItems <= STAFF_PAGE_SIZE) return null;
  const count = Math.max(1, Number(pageCount) || 1), current = Math.min(count, Math.max(1, Number(page) || 1));
  const nums = count <= 6 ? Array.from({ length: count }, (_, i) => i + 1) : current <= 4 ? [1, 2, 3, 4, "end", count] : current >= count - 3 ? [1, "start", count - 3, count - 2, count - 1, count] : [1, "start", current - 1, current, current + 1, "end", count];
  return <nav className="attendance-pagination" aria-label="Attendance activity pagination"><span>Page {current} of {count}</span><div><button type="button" disabled={current <= 1} onClick={() => onPageChange(current - 1)}>Previous</button>{nums.map((n, i) => typeof n === "string" ? <span className="attendance-pagination-ellipsis" key={n}>{"…"}</span> : <button type="button" key={`${n}-${i}`} onClick={() => onPageChange(n)} aria-current={n === current ? "page" : undefined} className={n === current ? "is-current" : ""} aria-label={`Page ${n}`}>{n}</button>)}<button type="button" disabled={current >= count} onClick={() => onPageChange(current + 1)}>Next</button></div></nav>;
}

const statusClass = status => ({ "Grace Time":"grace", Delayed:"delayed", Absent:"absent", Leave:"leave", Permission:"permission", Present:"present" }[status] || "other");

function displayLocation(location) {
  if (typeof location === "string") {
    const coordinates = location.match(/^\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\s*$/);
    return coordinates ? { address: "", coordinates: `${coordinates[1]}, ${coordinates[2]}` } : { address: location.trim(), coordinates: "" };
  }
  if (!location || typeof location !== "object") return { address: "", coordinates: "" };
  const { latitude, longitude } = location;
  const valid = typeof latitude === "number" && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 && typeof longitude === "number" && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
  return { address: typeof location.address === "string" ? location.address.trim() : "", coordinates: valid ? `${latitude}, ${longitude}` : "" };
}

function LocationPhotoDetails({ location, hasPhoto, onViewPhoto }) {
  const label = location.address || (location.coordinates ? "Address unavailable" : "Location unavailable");
  return <div className="staff-location-photo">
    <div className="staff-location-primary"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/></svg><span>{label}</span></div>
    {location.coordinates && <div className="staff-location-coordinates"><svg className="staff-location-gps-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg><span className="staff-location-coordinate-label">GPS</span><span>{location.coordinates}</span></div>}
    <div className="staff-location-photo-action">{hasPhoto ? <button type="button" className="staff-photo-action" onClick={onViewPhoto}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h4l1.5-2h5L16 7h4v12H4z"/><circle cx="12" cy="13" r="3.2"/></svg>View photo</button> : <span className="staff-photo-unavailable">No photo</span>}</div>
  </div>;
}
export default function Attendance({ records = [], notify }) {
  const currentMonth = localMonthKey();
  const [month, setMonth] = useState(currentMonth);
  const [workingDayConfiguration, setWorkingDayConfiguration] = useState(null);
  const [workingDaysLoading, setWorkingDaysLoading] = useState(false);
  const [correctionRequests, setCorrectionRequests] = useState([]);
  const [requestDate, setRequestDate] = useState(localDateKey(new Date()));
  const [requestField, setRequestField] = useState("checkIn");
  const [requestedTime, setRequestedTime] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const [activityPage, setActivityPage] = useState(1);
  const years = [...new Set(Array.from({ length: 11 }, (_, index) => String(Number(currentMonth.slice(0, 4)) - 5 + index)).concat(records.map(record => record.date.slice(0, 4))))].sort();
  useEffect(() => { let active = true; setWorkingDayConfiguration(null); setWorkingDaysLoading(true); staffApi.request(`/attendance/working-days/${month}`).then(value => active && setWorkingDayConfiguration(value)).catch(() => active && setWorkingDayConfiguration(null)).finally(() => active && setWorkingDaysLoading(false)); return () => { active = false; }; }, [month]);
  useEffect(() => { let active = true; staffApi.request("/attendance/correction-requests").then(value => active && setCorrectionRequests(Array.isArray(value) ? value : [])).catch(() => active && setCorrectionRequests([])); return () => { active = false; }; }, []);
  useEffect(() => () => { if (photo?.url) URL.revokeObjectURL(photo.url); }, [photo]);
  async function submitCorrectionRequest(event) { event.preventDefault(); try { const saved = await staffApi.request("/attendance/correction-requests", { method: "POST", body: { date: requestDate, requestedValues: { [requestField]: requestedTime }, reason: requestReason } }); setCorrectionRequests(current => [saved, ...current]); setRequestReason(""); setRequestedTime(""); notify?.("success", "Correction request sent."); } catch (error) { notify?.("error", error.message || "Correction request could not be sent."); } }
  async function viewPhoto(record) { setPhotoError(""); try { const url = await getStaffAttendancePhoto(record.id); setPhoto({ url, date: record.date }); } catch (error) { setPhotoError(error.message || "Attendance photo could not be loaded."); } }
  const monthlyRecords = useMemo(() => records.filter(record => record.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date) || (b.checkin || "").localeCompare(a.checkin || "")), [records, month]);
  const activityPageCount = Math.max(1, Math.ceil(monthlyRecords.length / STAFF_PAGE_SIZE));
  const pagedMonthlyRecords = monthlyRecords.slice((activityPage - 1) * STAFF_PAGE_SIZE, activityPage * STAFF_PAGE_SIZE);
  useEffect(() => { setActivityPage(1); }, [month]);
  useEffect(() => { setActivityPage(current => Math.min(current, activityPageCount)); }, [activityPageCount]);
  const today = new Date(); const todayKey = localDateKey(today); const todayRecord = records.find(record => record.date === todayKey);
  const present = monthlyRecords.filter(record => record.status === "Present").length;
  const grace = monthlyRecords.filter(record => record.status === "Grace Time").length;
  const delayed = monthlyRecords.filter(record => record.status === "Delayed").length;
  const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return <section className="staff-attendance">
    <header className="portal-page-heading"><span className="portal-eyebrow">YOUR TIME, AT A GLANCE</span><h1>Attendance</h1><p>Track today’s schedule and your attendance progress.</p></header>
    <div className="attendance-today"><div className="attendance-today-content"><span className="portal-eyebrow">TODAY · {today.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span><h2>{todayRecord ? "Today’s attendance" : "Your day is ready when you are"}</h2><div className="attendance-today-details"><p><span>Check-in</span><strong>{todayRecord?.checkin || "Not checked in"}</strong></p><p><span>Check-out</span><strong>{todayRecord?.checkout || "Not checked out"}</strong></p><p className="attendance-today-status-row"><span>Status</span><strong className={`attendance-today-status ${todayRecord?.status ? `is-${statusClass(todayRecord.status)}` : "is-unrecorded"}`}>{todayRecord?.status || "Not recorded"}</strong></p></div></div><div className="attendance-today-actions"><a href={todayRecord ? "/checkout" : "/checkin"} data-app-link><span>{todayRecord ? "Check out" : "Check in"}</span><span className="attendance-today-action-arrow" aria-hidden="true">→</span></a></div></div>
    <div className="attendance-toolbar staff-monthly-toolbar"><h2>{monthLabel} summary</h2><div className="attendance-period-selectors"><label>Month<select value={month.slice(5)} onChange={event => setMonth(`${month.slice(0, 4)}-${event.target.value}`)}>{Array.from({ length: 12 }, (_, index) => <option key={index} value={String(index + 1).padStart(2, "0")}>{new Date(2000, index, 1).toLocaleDateString("en-US", { month: "long" })}</option>)}</select></label><label>Year<select value={month.slice(0, 4)} onChange={event => setMonth(`${event.target.value}-${month.slice(5)}`)}>{years.map(value => <option key={value}>{value}</option>)}</select></label><button type="button" onClick={() => setMonth(currentMonth)}>Current month</button></div></div>
    <div className="attendance-kpis"><article><i>▦</i><small>WORKING DAYS</small><b>{workingDaysLoading ? "…" : workingDayConfiguration?.configured ? workingDayConfiguration.totalWorkingDays : "Not Configured"}</b><span>Selected company dates</span></article><article><i>▦</i><small>TRACKED DAYS</small><b>{monthlyRecords.length}</b><span>Attendance records in selected month</span></article><article><i>✓</i><small>PRESENT</small><b>{present}</b><span>Arrival before 10:30 AM</span></article><article><i>◷</i><small>GRACE TIME</small><b>{grace}</b><span>10:30–10:35 AM inclusive</span></article><article><i>!</i><small>DELAYED</small><b>{delayed}</b><span>After 10:35 AM</span></article></div>
    {!workingDaysLoading && workingDayConfiguration && !workingDayConfiguration.configured && <p className="attendance-config-note">Working days are not configured for {month}. Ask an administrator to set this month’s calendar.</p>}
    <article className="portal-card attendance-recent"><div><h2>Attendance activity</h2><p>Sorted newest first · {monthLabel}</p></div>{monthlyRecords.length ? <><div className="attendance-rows"><div className="attendance-row-header"><b>Date</b><b>Check-in</b><b>Check-out</b><b>Status</b><b>Location / photo</b></div>{pagedMonthlyRecords.map(record => { const location = displayLocation(record.location); return <div className="attendance-record-row" key={record.id || `${record.date}-${record.checkin}`}><span data-label="Date" className="attendance-date">{new Date(`${record.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span><span data-label="Check-in">{record.checkin || "—"}</span><span data-label="Check-out">{record.checkout || "No check-out"}</span><b data-label="Status" className={`attendance-status attendance-status--${statusClass(record.status)}`}>{record.status || "Unknown"}</b><span data-label="Location / photo" className="attendance-location-cell"><LocationPhotoDetails location={location} hasPhoto={record.hasPhoto} onViewPhoto={() => viewPhoto(record)} /></span></div>; })}</div><AttendanceActivityPagination page={activityPage} pageCount={activityPageCount} totalItems={monthlyRecords.length} onPageChange={setActivityPage} /></> : <p className="attendance-empty">No attendance records for this month.</p>}</article>
    {photoError && <p className="attendance-photo-error" role="alert">{photoError}</p>}{photo && <div className="attendance-photo-overlay" role="presentation" onClick={() => setPhoto(null)}><section role="dialog" aria-modal="true" aria-label="Attendance check-in photo" onClick={event => event.stopPropagation()}><button type="button" onClick={() => setPhoto(null)}>Close</button><h2>Check-in photo · {photo.date}</h2><img src={photo.url} alt={`Attendance check-in for ${photo.date}`} /></section></div>}
    <article className="portal-card attendance-recent attendance-corrections-section"><div><h2>Attendance correction requests</h2><p>Request a correction when a check-in or check-out is missing or incorrect.</p></div><form className="attendance-correction-request" onSubmit={submitCorrectionRequest}><label>Date<input type="date" value={requestDate} onChange={event => setRequestDate(event.target.value)} required /></label><label>Field<select value={requestField} onChange={event => setRequestField(event.target.value)}><option value="checkIn">Check-in</option><option value="checkOut">Check-out</option></select></label><label>Requested time<input type="time" value={requestedTime} onChange={event => setRequestedTime(event.target.value)} required /></label><label className="attendance-correction-reason">Reason<textarea value={requestReason} onChange={event => setRequestReason(event.target.value)} maxLength="1000" required /></label><button className="portal-button-primary">Submit request</button></form>{correctionRequests.filter(item => item.workDate?.startsWith(month)).map(item => <p key={item._id || item.id}>{item.workDate} · {item.status}{item.status === "Rejected" && item.reviewReason ? ` · ${item.reviewReason}` : ""}</p>)}</article>
    <p className="portal-disclaimer">Attendance status follows your organization&apos;s policy. A missing record does not imply an absence.</p>
  </section>;
}
