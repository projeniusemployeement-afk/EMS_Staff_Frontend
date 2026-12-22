import { useEffect, useMemo, useState } from "react";
import "./history.css";
import { localMonthKey } from "../../dateTime.js";
import { getStaffAttendancePhoto } from "../../api.js";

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

export default function History({ records = [] }) {
  const currentMonth = localMonthKey();
  const [year, setYear] = useState(currentMonth.slice(0, 4));
  const [monthNumber, setMonthNumber] = useState(currentMonth.slice(5));
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const month = `${year}-${monthNumber}`;
  useEffect(() => () => { if (photo?.url) URL.revokeObjectURL(photo.url); }, [photo]);
  const data = useMemo(() => records.filter(record => record.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date) || (b.checkin || "").localeCompare(a.checkin || "")), [records, month]);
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
      <div className="history-table-wrap"><table><thead><tr><th>DATE</th><th>DAY</th><th>CHECK IN</th><th>CHECK OUT</th><th>STATUS</th><th>LOCATION & PHOTO</th></tr></thead><tbody>{data.length ? data.map(record => {
        const location = displayLocation(record.location);
        return <tr key={record.id || `${record.date}-${record.checkin}`}><td>{new Date(`${record.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}</td><td>{new Date(`${record.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" })}</td><td>{record.checkin || "—"}</td><td>{record.checkout || "—"}</td><td><span className={`history-badge ${statusClass(record.status)}`}>{record.status || "Other"}</span></td><td>{location.address ? <><span>{location.address}</span>{location.coordinates && <small className="history-location-coordinates">GPS: {location.coordinates}</small>}</> : location.coordinates ? <><span>Address unavailable</span><small className="history-location-coordinates">GPS: {location.coordinates}</small></> : "—"}{record.hasPhoto && <button type="button" className="history-photo-button" onClick={() => viewPhoto(record)}>View photo</button>}</td></tr>;
      }) : <tr><td colSpan="6" className="history-empty">No attendance records for this month.</td></tr>}</tbody></table></div>
    </article>
    {photoError && <p role="alert" className="history-photo-error">{photoError}</p>}
    {photo && <div className="history-photo-overlay" role="presentation" onClick={() => setPhoto(null)}><section role="dialog" aria-modal="true" aria-label="Attendance check-in photo" onClick={event => event.stopPropagation()}><button type="button" onClick={() => setPhoto(null)}>Close</button><h2>Check-in photo · {photo.date}</h2><img src={photo.url} alt={`Attendance check-in for ${photo.date}`} /></section></div>}
    <p className="portal-disclaimer">Address labels use © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>. Original GPS coordinates remain stored with each record.</p>
  </section>;
}
