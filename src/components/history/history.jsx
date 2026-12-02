import { useMemo, useState } from "react";
import "./history.css";
import { localMonthKey } from "../../dateTime.js";

function displayLocation(location) {
  if (typeof location === "string") {
    const coordinates = location.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    return coordinates ? { address: "", coordinates: `${coordinates[1]}, ${coordinates[2]}` } : { address: location.trim(), coordinates: "" };
  }
  if (!location || typeof location !== "object") return { address: "", coordinates: "" };
  const { latitude, longitude } = location;
  const validCoordinates = typeof latitude === "number" && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 && typeof longitude === "number" && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
  return { address: typeof location.address === "string" ? location.address.trim() : "", coordinates: validCoordinates ? `${String(latitude)}, ${String(longitude)}` : "" };
}

export default function History({ records = [] }) {
  const [month, setMonth] = useState(localMonthKey);
  const data = useMemo(() => records.filter(record => record.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date) || (b.checkin || "").localeCompare(a.checkin || "")), [records, month]);
  const present = data.filter(record => record.status === "Present").length;
  const delayed = data.filter(record => record.status === "Delayed").length;
  const grace = data.filter(record => record.status === "Grace Time").length;
  const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return <section className="staff-history">
    <header className="portal-page-heading"><span className="portal-eyebrow">YOUR TIME, AT A GLANCE</span><h1>Attendance history</h1><p>Review your check-in and check-out records.</p></header>
    <div className="history-summary"><article><small>TRACKED DAYS</small><strong>{data.length}</strong></article><article><small>PRESENT</small><strong>{present}</strong></article><article><small>DELAYED</small><strong>{delayed}</strong></article><article><small>GRACE TIME</small><strong>{grace}</strong></article></div>
    <article className="portal-card history-card">
      <div className="history-toolbar"><div><h2>Daily records</h2><p>Attendance records for {monthLabel}</p></div><label>Month <input type="month" value={month} onChange={event => setMonth(event.target.value)} /></label></div>
      <div className="history-table-wrap"><table><thead><tr><th>DATE</th><th>DAY</th><th>CHECK IN</th><th>CHECK OUT</th><th>STATUS</th><th>LOCATION</th></tr></thead>
        <tbody>{data.length ? data.map(record => {
          const location = displayLocation(record.location);
          return <tr key={`${record.date}-${record.checkin}`}>
            <td>{new Date(`${record.date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}</td>
            <td>{new Date(`${record.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" })}</td>
            <td>{record.checkin || "—"}</td>
            <td>{record.checkout || "—"}</td>
            <td><span className={`history-badge ${record.status === "Delayed" ? "delayed" : record.status === "Grace Time" ? "grace" : "present"}`}>{record.status || "Other"}</span></td>
            <td>{location.address ? <><span>{location.address}</span>{location.coordinates && <small className="history-location-coordinates">GPS: {location.coordinates}</small>}</> : location.coordinates ? <><span>Address unavailable</span><small className="history-location-coordinates">GPS: {location.coordinates}</small></> : "—"}</td>
          </tr>;
        }) : <tr><td colSpan="6" className="history-empty">No attendance records for this month.</td></tr>}</tbody>
      </table></div>
    </article>
    <p className="portal-disclaimer">Address labels use © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>. Original GPS coordinates remain stored with each record.</p>
  </section>;
}