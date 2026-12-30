import { useEffect, useMemo, useState } from "react";
import "./history.css";
import { localMonthKey } from "../../dateTime.js";
import { getStaffAttendancePhoto } from "../../api.js";
const STAFF_PAGE_SIZE = 10;

function DailyHistoryPagination({ page, pageCount, totalItems, onPageChange }) {
  if (totalItems <= STAFF_PAGE_SIZE) return null;
  const count = Math.max(1, Number(pageCount) || 1), current = Math.min(count, Math.max(1, Number(page) || 1));
  const nums = count <= 6 ? Array.from({ length: count }, (_, i) => i + 1) : current <= 4 ? [1, 2, 3, 4, "end", count] : current >= count - 3 ? [1, "start", count - 3, count - 2, count - 1, count] : [1, "start", current - 1, current, current + 1, "end", count];
  return <nav className="history-pagination" aria-label="Daily records pagination"><span>Page {current} of {count}</span><div><button type="button" disabled={current <= 1} onClick={() => onPageChange(current - 1)}>Previous</button>{nums.map((n, i) => typeof n === "string" ? <span className="history-pagination-ellipsis" key={n}>{"…"}</span> : <button type="button" key={`${n}-${i}`} onClick={() => onPageChange(n)} aria-current={n === current ? "page" : undefined} className={n === current ? "is-current" : ""} aria-label={`Page ${n}`}>{n}</button>)}<button type="button" disabled={current >= count} onClick={() => onPageChange(current + 1)}>Next</button></div></nav>;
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
const statusClass = status => ({ "Grace Time":"grace", Delayed:"delayed", Absent:"absent", Leave:"leave", Permission:"permission", Present:"present" }[status] || "other");

function LocationPhotoDetails({ location, hasPhoto, onViewPhoto }) {
  const label = location.address || (location.coordinates ? "Address unavailable" : "Location unavailable");
  return <div className="staff-location-photo">
    <div className="staff-location-primary"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/></svg><span>{label}</span></div>
    {location.coordinates && <div className="staff-location-coordinates"><svg className="staff-location-gps-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg><span className="staff-location-coordinate-label">GPS</span><span>{location.coordinates}</span></div>}
    <div className="staff-location-photo-action">{hasPhoto ? <button type="button" className="staff-photo-action" onClick={onViewPhoto}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h4l1.5-2h5L16 7h4v12H4z"/><circle cx="12" cy="13" r="3.2"/></svg>View photo</button> : <span className="staff-photo-unavailable">No photo</span>}</div>
  </div>;
}

export default function History({ records = [] }) {
  const currentMonth = localMonthKey();
  const [year, setYear] = useState(currentMonth.slice(0, 4));
  const [monthNumber, setMonthNumber] = useState(currentMonth.slice(5));
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const [recordsPage, setRecordsPage] = useState(1);
  const month = `${year}-${monthNumber}`;
  useEffect(() => () => { if (photo?.url) URL.revokeObjectURL(photo.url); }, [photo]);
  const data = useMemo(() => records.filter(record => record.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date) || (b.checkin || "").localeCompare(a.checkin || "")), [records, month]);
  const recordsPageCount = Math.max(1, Math.ceil(data.length / STAFF_PAGE_SIZE));
  const pagedData = data.slice((recordsPage - 1) * STAFF_PAGE_SIZE, recordsPage * STAFF_PAGE_SIZE);
  useEffect(() => { setRecordsPage(1); }, [month]);
  useEffect(() => { setRecordsPage(current => Math.min(current, recordsPageCount)); }, [recordsPageCount]);
  const present = data.filter(record => record.status === "Present").length;
  const delayed = data.filter(record => record.status === "Delayed").length;
  const grace = data.filter(record => record.status === "Grace Time").length;
  const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const baseYear = Number(currentMonth.slice(0, 4));
  const years = [...new Set(Array.from({ length: 11 }, (_, index) => String(baseYear - 5 + index)).concat(records.map(record => record.date.slice(0, 4))))].sort();

  async function viewPhoto(record) {
    setPhotoError("");
    try { const url = await getStaffAttendancePhoto(record.id); setPhoto({ url, date: record.date }); }
    catch (error) { setPhotoError(error.message || "Attendance photo could not be loaded."); }
  }

  return <section className="staff-history">
    <header className="portal-page-heading"><span className="portal-eyebrow">YOUR TIME, AT A GLANCE</span><h1>Attendance history</h1><p>Review your check-in and check-out records.</p></header>
    <div className="history-summary"><article><small>TRACKED DAYS</small><strong>{data.length}</strong></article><article><small>PRESENT</small><strong>{present}</strong></article><article><small>DELAYED</small><strong>{delayed}</strong></article><article><small>GRACE TIME</small><strong>{grace}</strong></article></div>
    <article className="portal-card history-card">
      <div className="history-toolbar"><div><h2>Daily records</h2><p>Attendance records for {monthLabel}</p></div><div className="history-period-selectors"><label>Month<select value={monthNumber} onChange={event => setMonthNumber(event.target.value)}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={String(index + 1).padStart(2, "0")}>{new Date(2000, index, 1).toLocaleDateString("en-US", { month: "long" })}</option>)}</select></label><label>Year<select value={year} onChange={event => setYear(event.target.value)}>{years.map(value => <option key={value}>{value}</option>)}</select></label><button type="button" onClick={() => { setYear(currentMonth.slice(0, 4)); setMonthNumber(currentMonth.slice(5)); }}>Current month</button></div></div>
      <div className="history-table-wrap"><table><thead><tr><th>DATE</th><th>DAY</th><th>CHECK IN</th><th>CHECK OUT</th><th>STATUS</th><th>LOCATION & PHOTO</th></tr></thead><tbody>{data.length ? pagedData.map(record => {
        const location = displayLocation(record.location);
        return <tr key={record.id || `${record.date}-${record.checkin}`}><td>{new Date(`${record.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}</td><td>{new Date(`${record.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" })}</td><td>{record.checkin || "—"}</td><td>{record.checkout || "—"}</td><td><span className={`history-badge ${statusClass(record.status)}`}>{record.status || "Other"}</span></td><td className="history-location-cell"><LocationPhotoDetails location={location} hasPhoto={record.hasPhoto} onViewPhoto={() => viewPhoto(record)} /></td></tr>;
      }) : <tr><td colSpan="6" className="history-empty">No attendance records for this month.</td></tr>}</tbody></table></div>
      <DailyHistoryPagination page={recordsPage} pageCount={recordsPageCount} totalItems={data.length} onPageChange={setRecordsPage} />
    </article>
    {photoError && <p role="alert" className="history-photo-error">{photoError}</p>}
    {photo && <div className="history-photo-overlay" role="presentation" onClick={() => setPhoto(null)}><section role="dialog" aria-modal="true" aria-label="Attendance check-in photo" onClick={event => event.stopPropagation()}><button type="button" onClick={() => setPhoto(null)}>Close</button><h2>Check-in photo · {photo.date}</h2><img src={photo.url} alt={`Attendance check-in for ${photo.date}`} /></section></div>}
    <p className="portal-disclaimer">Address labels use © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>. Original GPS coordinates remain stored with each record.</p>
  </section>;
}
