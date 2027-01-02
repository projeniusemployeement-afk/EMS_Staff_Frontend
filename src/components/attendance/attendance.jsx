import { useEffect, useMemo, useRef, useState } from "react";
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

const statusClass = status => ({ "Grace Time":"grace", Grace:"grace", Delayed:"delayed", Late:"delayed", "Half-day":"delayed", Absent:"absent", Rejected:"absent", Leave:"leave", "Approved Leave":"leave", Permission:"permission", Present:"present", Pending:"pending", Reviewing:"pending", Approved:"present", Holiday:"grace" }[status] || "other");

function AttendanceYearSelect({ value, years, onChange }) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(Math.max(0, years.indexOf(value)));
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = event => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector(`[data-year-index="${highlighted}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [open, highlighted]);

  useEffect(() => {
    if (open) menuRef.current?.querySelector(`[data-year-index="${highlighted}"]`)?.focus();
  }, [open]);

  function chooseYear(index) {
    const year = years[index];
    if (year) onChange(year);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleTriggerKeyDown(event) {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      setHighlighted(Math.max(0, years.indexOf(value)));
      setOpen(true);
    }
  }

  function handleMenuKeyDown(event) {
    if (event.key === "Escape") { event.preventDefault(); setOpen(false); triggerRef.current?.focus(); return; }
    if (event.key === "Tab") { setOpen(false); return; }
    if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      if (event.key === "ArrowDown") setHighlighted(index => Math.min(years.length - 1, index + 1));
      else if (event.key === "ArrowUp") setHighlighted(index => Math.max(0, index - 1));
      else if (event.key === "Home") setHighlighted(0);
      else if (event.key === "End") setHighlighted(years.length - 1);
      else chooseYear(highlighted);
    }
  }

  return <div className="attendance-year-select" ref={rootRef}>
    <button ref={triggerRef} type="button" className="attendance-year-trigger" aria-haspopup="listbox" aria-expanded={open} aria-label="Year" onClick={() => { setHighlighted(Math.max(0, years.indexOf(value))); setOpen(current => !current); }} onKeyDown={handleTriggerKeyDown}>
      <span>{value}</span><span className="attendance-year-chevron" aria-hidden="true">▾</span>
    </button>
    {open && <div className="attendance-year-options" role="listbox" aria-label="Choose year" ref={menuRef} onKeyDown={handleMenuKeyDown}>
      {years.map((year, index) => <button type="button" role="option" aria-selected={year === value} data-year-index={index} className={`${year === value ? "is-selected " : ""}${index === highlighted ? "is-highlighted" : ""}`} key={year} onMouseEnter={() => setHighlighted(index)} onClick={() => chooseYear(index)}>{year}</button>)}
    </div>}
  </div>;
}

function formatRequestDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

function formatRequestSubmittedAt(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

function validateCorrectionRequest(date, field, time, reason) {
  const errors = {};
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
  if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) errors.date = "Choose a valid date.";
  if (!["checkIn", "checkOut"].includes(field)) errors.field = "Choose check-in or check-out.";
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.time = "Enter a valid requested time.";
  if (!reason.trim()) errors.reason = "Enter a reason for this request.";
  return errors;
}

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
  const [correctionRequestsLoading, setCorrectionRequestsLoading] = useState(true);
  const [correctionRequestsError, setCorrectionRequestsError] = useState("");
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);
  const [correctionErrors, setCorrectionErrors] = useState({});
  const [viewingCorrection, setViewingCorrection] = useState(null);
  const [editingCorrection, setEditingCorrection] = useState(null);
  const [editDate, setEditDate] = useState("");
  const [editField, setEditField] = useState("checkIn");
  const [editTime, setEditTime] = useState("");
  const [editReason, setEditReason] = useState("");
  const [editErrors, setEditErrors] = useState({});
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [requestDate, setRequestDate] = useState(localDateKey(new Date()));
  const [requestField, setRequestField] = useState("checkIn");
  const [requestedTime, setRequestedTime] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const [activityPage, setActivityPage] = useState(1);
  const selectedYear = month.slice(0, 4);
  const years = [...new Set(Array.from({ length: 11 }, (_, index) => String(Number(currentMonth.slice(0, 4)) - 5 + index)).concat(records.map(record => record.date.slice(0, 4))))].sort();
  useEffect(() => { let active = true; setWorkingDayConfiguration(null); setWorkingDaysLoading(true); staffApi.request(`/attendance/working-days/${month}`).then(value => active && setWorkingDayConfiguration(value)).catch(() => active && setWorkingDayConfiguration(null)).finally(() => active && setWorkingDaysLoading(false)); return () => { active = false; }; }, [month]);
  useEffect(() => { let active = true; staffApi.request("/attendance/correction-requests").then(value => active && setCorrectionRequests(Array.isArray(value) ? value : [])).catch(error => { if (active) { setCorrectionRequests([]); setCorrectionRequestsError(error.message || "Correction requests could not be loaded."); } }).finally(() => active && setCorrectionRequestsLoading(false)); return () => { active = false; }; }, []);
  useEffect(() => () => { if (photo?.url) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => {
    if (!viewingCorrection && !editingCorrection) return undefined;
    const closeOnEscape = event => {
      if (event.key !== "Escape") return;
      if (viewingCorrection) setViewingCorrection(null);
      if (editingCorrection && !editSubmitting) setEditingCorrection(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [viewingCorrection, editingCorrection, editSubmitting]);
  async function reloadCorrectionRequests() {
    setCorrectionRequestsLoading(true);
    setCorrectionRequestsError("");
    try { const value = await staffApi.request("/attendance/correction-requests"); setCorrectionRequests(Array.isArray(value) ? value : []); }
    catch (error) { setCorrectionRequestsError(error.message || "Correction requests could not be loaded."); }
    finally { setCorrectionRequestsLoading(false); }
  }
  function clearCorrectionError(field) { setCorrectionErrors(current => { if (!current[field]) return current; const next = { ...current }; delete next[field]; return next; }); }
  async function submitCorrectionRequest(event) {
    event.preventDefault();
    const trimmedReason = requestReason.trim();
    const errors = validateCorrectionRequest(requestDate, requestField, requestedTime, trimmedReason);
    setCorrectionErrors(errors);
    if (Object.keys(errors).length || correctionSubmitting) return;
    setCorrectionSubmitting(true);
    try {
      const saved = await staffApi.request("/attendance/correction-requests", { method: "POST", body: { date: requestDate, requestedValues: { [requestField]: requestedTime }, reason: trimmedReason } });
      setCorrectionRequests(current => [saved, ...current]);
      setRequestReason(""); setRequestedTime(""); setCorrectionErrors({});
      notify?.("success", "Correction request sent.");
      await reloadCorrectionRequests();
    } catch (error) { notify?.("error", error.message || "Correction request could not be sent."); }
    finally { setCorrectionSubmitting(false); }
  }
  function beginCorrectionEdit(item) {
    if (item.status !== "Pending") return;
    setEditingCorrection(item);
    setEditDate(item.workDate || "");
    setEditField(item.requestedValues?.checkOut ? "checkOut" : "checkIn");
    setEditTime(item.requestedValues?.checkIn || item.requestedValues?.checkOut || "");
    setEditReason(item.reason || "");
    setEditErrors({});
  }
  async function saveCorrectionEdit(event) {
    event.preventDefault();
    if (!editingCorrection || editingCorrection.status !== "Pending") return;
    const trimmedReason = editReason.trim();
    const errors = validateCorrectionRequest(editDate, editField, editTime, trimmedReason);
    setEditErrors(errors);
    if (Object.keys(errors).length || editSubmitting) return;
    setEditSubmitting(true);
    try {
      const requestId = editingCorrection._id || editingCorrection.id;
      await staffApi.request(`/attendance/correction-requests/${encodeURIComponent(requestId)}`, { method: "PATCH", body: { date: editDate, requestedValues: { [editField]: editTime }, reason: trimmedReason } });
      notify?.("success", "Correction request updated.");
      setEditingCorrection(null);
      await reloadCorrectionRequests();
    } catch (error) { notify?.("error", error.message || "Correction request could not be updated."); }
    finally { setEditSubmitting(false); }
  }
  async function viewPhoto(record) { setPhotoError(""); try { const url = await getStaffAttendancePhoto(record.id); setPhoto({ url, date: record.date }); } catch (error) { setPhotoError(error.message || "Attendance photo could not be loaded."); } }
  const monthlyRecords = useMemo(() => records.filter(record => record.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date) || (b.checkin || "").localeCompare(a.checkin || "")), [records, month]);
  const activityPageCount = Math.max(1, Math.ceil(monthlyRecords.length / STAFF_PAGE_SIZE));
  const pagedMonthlyRecords = monthlyRecords.slice((activityPage - 1) * STAFF_PAGE_SIZE, activityPage * STAFF_PAGE_SIZE);
  const sortedCorrectionRequests = useMemo(() => [...correctionRequests].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()), [correctionRequests]);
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
    <div className="attendance-toolbar staff-monthly-toolbar"><h2>{monthLabel} summary</h2><div className="attendance-period-selectors"><label>Month<select value={month.slice(5)} onChange={event => setMonth(`${month.slice(0, 4)}-${event.target.value}`)}>{Array.from({ length: 12 }, (_, index) => <option key={index} value={String(index + 1).padStart(2, "0")}>{new Date(2000, index, 1).toLocaleDateString("en-US", { month: "long" })}</option>)}</select></label><label>Year<AttendanceYearSelect value={selectedYear} years={years} onChange={year => setMonth(`${year}-${month.slice(5)}`)} /></label><button type="button" onClick={() => setMonth(currentMonth)}>Current month</button></div></div>
    <div className="attendance-kpis"><article><i>▦</i><small>WORKING DAYS</small><b>{workingDaysLoading ? "…" : workingDayConfiguration?.configured ? workingDayConfiguration.totalWorkingDays : "Not Configured"}</b><span>Selected company dates</span></article><article><i>▦</i><small>TRACKED DAYS</small><b>{monthlyRecords.length}</b><span>Attendance records in selected month</span></article><article><i>✓</i><small>PRESENT</small><b>{present}</b><span>Arrival before 10:30 AM</span></article><article><i>◷</i><small>GRACE TIME</small><b>{grace}</b><span>10:30–10:35 AM inclusive</span></article><article><i>!</i><small>DELAYED</small><b>{delayed}</b><span>After 10:35 AM</span></article></div>
    {!workingDaysLoading && workingDayConfiguration && !workingDayConfiguration.configured && <p className="attendance-config-note">Working days are not configured for {month}. Ask an administrator to set this month’s calendar.</p>}
    <article className="portal-card attendance-recent"><div><h2>Attendance activity</h2><p>Sorted newest first · {monthLabel}</p></div>{monthlyRecords.length ? <><div className="attendance-rows"><div className="attendance-row-header"><b>Date</b><b>Check-in</b><b>Check-out</b><b>Status</b><b>Location / photo</b></div>{pagedMonthlyRecords.map(record => { const location = displayLocation(record.location); return <div className="attendance-record-row" key={record.id || `${record.date}-${record.checkin}`}><span data-label="Date" className="attendance-date">{new Date(`${record.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span><span data-label="Check-in">{record.checkin || "—"}</span><span data-label="Check-out">{record.checkout || "No check-out"}</span><b data-label="Status" className={`attendance-status attendance-status--${statusClass(record.status)}`}>{record.status || "Unknown"}</b><span data-label="Location / photo" className="attendance-location-cell"><LocationPhotoDetails location={location} hasPhoto={record.hasPhoto} onViewPhoto={() => viewPhoto(record)} /></span></div>; })}</div><AttendanceActivityPagination page={activityPage} pageCount={activityPageCount} totalItems={monthlyRecords.length} onPageChange={setActivityPage} /></> : <p className="attendance-empty">No attendance records for this month.</p>}</article>
    {photoError && <p className="attendance-photo-error" role="alert">{photoError}</p>}{photo && <div className="attendance-photo-overlay" role="presentation" onClick={() => setPhoto(null)}><section role="dialog" aria-modal="true" aria-label="Attendance check-in photo" onClick={event => event.stopPropagation()}><button type="button" onClick={() => setPhoto(null)}>Close</button><h2>Check-in photo · {photo.date}</h2><img src={photo.url} alt={`Attendance check-in for ${photo.date}`} /></section></div>}
    <article className="portal-card attendance-recent attendance-corrections-section">
      <div><h2>Attendance correction requests</h2><p>Request a correction when a check-in or check-out is missing or incorrect.</p></div>
      <form className="attendance-correction-request" onSubmit={submitCorrectionRequest} noValidate>
        <label htmlFor="attendance-correction-date"><span className="attendance-field-label">Date <span className="attendance-required" aria-hidden="true">*</span><span className="attendance-sr-only">(required)</span></span><input id="attendance-correction-date" type="date" value={requestDate} onChange={event => { setRequestDate(event.target.value); clearCorrectionError("date"); }} required aria-invalid={Boolean(correctionErrors.date)} aria-describedby={correctionErrors.date ? "attendance-correction-date-error" : undefined} />{correctionErrors.date && <span id="attendance-correction-date-error" className="attendance-field-error" role="alert">{correctionErrors.date}</span>}</label>
        <label htmlFor="attendance-correction-field"><span className="attendance-field-label">Field <span className="attendance-required" aria-hidden="true">*</span><span className="attendance-sr-only">(required)</span></span><select id="attendance-correction-field" value={requestField} onChange={event => { setRequestField(event.target.value); clearCorrectionError("field"); }} required aria-invalid={Boolean(correctionErrors.field)} aria-describedby={correctionErrors.field ? "attendance-correction-field-error" : undefined}><option value="checkIn">Check-in</option><option value="checkOut">Check-out</option></select>{correctionErrors.field && <span id="attendance-correction-field-error" className="attendance-field-error" role="alert">{correctionErrors.field}</span>}</label>
        <label htmlFor="attendance-correction-time"><span className="attendance-field-label">Requested time <span className="attendance-required" aria-hidden="true">*</span><span className="attendance-sr-only">(required)</span></span><input id="attendance-correction-time" type="time" value={requestedTime} onChange={event => { setRequestedTime(event.target.value); clearCorrectionError("time"); }} required aria-invalid={Boolean(correctionErrors.time)} aria-describedby={correctionErrors.time ? "attendance-correction-time-error" : undefined} />{correctionErrors.time && <span id="attendance-correction-time-error" className="attendance-field-error" role="alert">{correctionErrors.time}</span>}</label>
        <label className="attendance-correction-reason" htmlFor="attendance-correction-reason"><span className="attendance-field-label">Reason <span className="attendance-required" aria-hidden="true">*</span><span className="attendance-sr-only">(required)</span></span><textarea id="attendance-correction-reason" value={requestReason} onChange={event => { setRequestReason(event.target.value); clearCorrectionError("reason"); }} maxLength="1000" required aria-invalid={Boolean(correctionErrors.reason)} aria-describedby={correctionErrors.reason ? "attendance-correction-reason-error" : undefined} />{correctionErrors.reason && <span id="attendance-correction-reason-error" className="attendance-field-error" role="alert">{correctionErrors.reason}</span>}</label>
        <button className="portal-button-primary" type="submit" disabled={correctionSubmitting}>{correctionSubmitting ? "Submitting…" : "Submit request"}</button>
      </form>
    </article>
    <article className="portal-card attendance-recent attendance-my-corrections-card" aria-labelledby="attendance-my-corrections-heading">
      <div className="attendance-my-corrections-heading"><div><h2 id="attendance-my-corrections-heading">My Correction Requests</h2><p>Your submitted requests, with the latest shown first.</p></div><button type="button" onClick={reloadCorrectionRequests} disabled={correctionRequestsLoading}>{correctionRequestsLoading ? "Refreshing…" : "Refresh"}</button></div>
      {correctionRequestsError && <p className="attendance-correction-history-error" role="alert">{correctionRequestsError}</p>}
      {correctionRequestsLoading ? <p className="attendance-correction-history-message" role="status">Loading your correction requests…</p> : sortedCorrectionRequests.length ? <div className="attendance-correction-history-wrap"><table className="attendance-correction-history"><thead><tr><th scope="col">Date</th><th scope="col">Field</th><th scope="col">Requested time</th><th scope="col">Reason</th><th scope="col">Submitted</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>{sortedCorrectionRequests.map(item => { const requestedField = item.requestedValues?.checkIn ? "Check-in" : item.requestedValues?.checkOut ? "Check-out" : "—"; const time = item.requestedValues?.checkIn || item.requestedValues?.checkOut || "—"; return <tr key={item._id || item.id}><td data-label="Date">{formatRequestDate(item.workDate)}</td><td data-label="Field">{requestedField}</td><td data-label="Requested time">{time}</td><td data-label="Reason" className="attendance-correction-history-reason">{item.reason || "—"}{item.status === "Rejected" && item.reviewReason && <small>Review note: {item.reviewReason}</small>}</td><td data-label="Submitted">{formatRequestSubmittedAt(item.createdAt)}</td><td data-label="Status"><span className={`attendance-status attendance-status--${statusClass(item.status)}`}>{item.status || "Unknown"}</span></td><td data-label="Action"><span className="attendance-correction-actions"><button type="button" onClick={() => setViewingCorrection(item)}>View</button>{item.status === "Pending" && <button type="button" onClick={() => beginCorrectionEdit(item)}>Edit</button>}</span></td></tr>; })}</tbody></table></div> : <p className="attendance-correction-history-message">You haven’t submitted any correction requests yet.</p>}
    </article>
    {viewingCorrection && <div className="attendance-request-modal-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setViewingCorrection(null); }}><section className="attendance-request-modal" role="dialog" aria-modal="true" aria-labelledby="attendance-request-view-heading"><div className="attendance-request-modal-heading"><div><span className="portal-eyebrow">ATTENDANCE REQUEST</span><h2 id="attendance-request-view-heading">Correction request details</h2></div><button type="button" className="attendance-modal-close" onClick={() => setViewingCorrection(null)} aria-label="Close request details">×</button></div><dl className="attendance-request-details"><div><dt>Attendance date</dt><dd>{formatRequestDate(viewingCorrection.workDate)}</dd></div><div><dt>Requested field</dt><dd>{viewingCorrection.requestedValues?.checkIn ? "Check-in" : viewingCorrection.requestedValues?.checkOut ? "Check-out" : "—"}</dd></div><div><dt>Requested time</dt><dd>{viewingCorrection.requestedValues?.checkIn || viewingCorrection.requestedValues?.checkOut || "—"}</dd></div><div><dt>Submission date and time</dt><dd>{formatRequestSubmittedAt(viewingCorrection.createdAt)}</dd></div><div className="attendance-request-detail-wide"><dt>Reason</dt><dd>{viewingCorrection.reason || "—"}</dd></div><div><dt>Current status</dt><dd><span className={`attendance-status attendance-status--${statusClass(viewingCorrection.status)}`}>{viewingCorrection.status || "Unknown"}</span></dd></div>{viewingCorrection.reviewReason && <div className="attendance-request-detail-wide"><dt>Review reason/comment</dt><dd>{viewingCorrection.reviewReason}</dd></div>}</dl><div className="attendance-request-modal-footer"><button type="button" className="portal-button-primary" onClick={() => setViewingCorrection(null)}>Close</button></div></section></div>}
    {editingCorrection && <div className="attendance-request-modal-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !editSubmitting) setEditingCorrection(null); }}><section className="attendance-request-modal attendance-request-edit-modal" role="dialog" aria-modal="true" aria-labelledby="attendance-request-edit-heading"><div className="attendance-request-modal-heading"><div><span className="portal-eyebrow">PENDING REQUEST</span><h2 id="attendance-request-edit-heading">Edit correction request</h2></div><button type="button" className="attendance-modal-close" onClick={() => setEditingCorrection(null)} disabled={editSubmitting} aria-label="Close edit request">×</button></div><form className="attendance-correction-request attendance-correction-edit-form" onSubmit={saveCorrectionEdit} noValidate><label htmlFor="attendance-edit-date"><span className="attendance-field-label">Date <span className="attendance-required" aria-hidden="true">*</span><span className="attendance-sr-only">(required)</span></span><input id="attendance-edit-date" type="date" value={editDate} onChange={event => { setEditDate(event.target.value); setEditErrors(current => ({ ...current, date: undefined })); }} required aria-invalid={Boolean(editErrors.date)} />{editErrors.date && <span className="attendance-field-error" role="alert">{editErrors.date}</span>}</label><label htmlFor="attendance-edit-field"><span className="attendance-field-label">Field <span className="attendance-required" aria-hidden="true">*</span><span className="attendance-sr-only">(required)</span></span><select id="attendance-edit-field" value={editField} onChange={event => { setEditField(event.target.value); setEditErrors(current => ({ ...current, field: undefined })); }} required aria-invalid={Boolean(editErrors.field)}><option value="checkIn">Check-in</option><option value="checkOut">Check-out</option></select>{editErrors.field && <span className="attendance-field-error" role="alert">{editErrors.field}</span>}</label><label htmlFor="attendance-edit-time"><span className="attendance-field-label">Requested time <span className="attendance-required" aria-hidden="true">*</span><span className="attendance-sr-only">(required)</span></span><input id="attendance-edit-time" type="time" value={editTime} onChange={event => { setEditTime(event.target.value); setEditErrors(current => ({ ...current, time: undefined })); }} required aria-invalid={Boolean(editErrors.time)} />{editErrors.time && <span className="attendance-field-error" role="alert">{editErrors.time}</span>}</label><label className="attendance-correction-reason" htmlFor="attendance-edit-reason"><span className="attendance-field-label">Reason <span className="attendance-required" aria-hidden="true">*</span><span className="attendance-sr-only">(required)</span></span><textarea id="attendance-edit-reason" value={editReason} onChange={event => { setEditReason(event.target.value); setEditErrors(current => ({ ...current, reason: undefined })); }} maxLength="1000" required aria-invalid={Boolean(editErrors.reason)} />{editErrors.reason && <span className="attendance-field-error" role="alert">{editErrors.reason}</span>}</label><div className="attendance-request-edit-actions"><button type="button" className="attendance-secondary-button" onClick={() => setEditingCorrection(null)} disabled={editSubmitting}>Cancel</button><button type="submit" className="portal-button-primary" disabled={editSubmitting}>{editSubmitting ? "Saving…" : "Save changes"}</button></div></form></section></div>}
    <p className="portal-disclaimer">Attendance status follows your organization&apos;s policy. A missing record does not imply an absence.</p>
  </section>;
}
