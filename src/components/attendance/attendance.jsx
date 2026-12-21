import { useEffect, useMemo, useState } from "react";
import "./attendance.css";
import { localDateKey, localMonthKey } from "../../dateTime.js";
import { staffApi } from "../../api.js";
export default function Attendance({
  records = []
}) {
  const [month, setMonth] = useState(localMonthKey);
  const [workingDayConfiguration, setWorkingDayConfiguration] = useState(null);
  const [workingDaysLoading, setWorkingDaysLoading] = useState(false);
  const [correctionRequests, setCorrectionRequests] = useState([]);
  const [requestDate, setRequestDate] = useState(localDateKey(new Date()));
  const [requestField, setRequestField] = useState("checkIn");
  const [requestedTime, setRequestedTime] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  useEffect(() => {
    let active = true;
    setWorkingDayConfiguration(null);
    setWorkingDaysLoading(true);
    staffApi.request(`/attendance/working-days/${month}`).then(value => active && setWorkingDayConfiguration(value)).catch(() => active && setWorkingDayConfiguration(null)).finally(() => active && setWorkingDaysLoading(false));
    return () => { active = false; };
  }, [month]);
  useEffect(() => { let active = true; staffApi.request("/attendance/correction-requests").then(value => active && setCorrectionRequests(Array.isArray(value) ? value : [])).catch(() => active && setCorrectionRequests([])); return () => { active = false; }; }, []);
  async function submitCorrectionRequest(event) {
    event.preventDefault(); setRequestMessage("");
    try {
      const saved = await staffApi.request("/attendance/correction-requests", { method: "POST", body: { date: requestDate, requestedValues: { [requestField]: requestedTime }, reason: requestReason } });
      setCorrectionRequests(current => [saved, ...current]); setRequestReason(""); setRequestedTime(""); setRequestMessage("Correction request sent to your administrator.");
    } catch (error) { setRequestMessage(error.message || "Correction request could not be sent."); }
  }
  const monthlyRecords = useMemo(() => records.filter(record => record.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date) || (b.checkin || "").localeCompare(a.checkin || "")), [records, month]);
  const today = new Date();
  const todayKey = localDateKey(today);
  const todayRecord = records.find(record => record.date === todayKey);
  const present = monthlyRecords.filter(record => record.status === "Present").length;
  const grace = monthlyRecords.filter(record => record.status === "Grace Time").length;
  const delayed = monthlyRecords.filter(record => record.status === "Delayed").length;
  const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric"
  });
  return <section className="staff-attendance">
      <header className="portal-page-heading"><span className="portal-eyebrow">YOUR TIME, AT A GLANCE</span><h1>Attendance</h1><p>Track today’s schedule and your attendance progress.</p></header>
      <div className="attendance-today"><div><span className="portal-eyebrow">TODAY · {today.toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric"
          })}</span><h2>{todayRecord ? "You’re checked in" : "Your day is ready when you are"}</h2><p>{todayRecord ? `Checked in ${todayRecord.checkin} · ${todayRecord.status}` : "Check in to start your attendance record."}</p></div><a href={todayRecord ? "/checkout" : "/checkin"} data-app-link>{todayRecord ? "Check out →" : "Check in →"}</a></div>
      <div className="attendance-toolbar staff-monthly-toolbar"><h2>{monthLabel} summary</h2><label>Month <input type="month" aria-label="Select attendance month" value={month} onChange={event => setMonth(event.target.value)} /></label></div>
      <div className="attendance-kpis"><article><i>▦</i><small>WORKING DAYS</small><b>{workingDaysLoading ? "…" : workingDayConfiguration?.configured ? workingDayConfiguration.totalWorkingDays : "Not Configured"}</b><span>Selected company dates</span></article><article><i>▦</i><small>TRACKED DAYS</small><b>{monthlyRecords.length}</b><span>Attendance records in selected month</span></article><article><i>✓</i><small>PRESENT</small><b>{present}</b><span>Arrival before 10:30 AM</span></article><article><i>◷</i><small>GRACE TIME</small><b>{grace}</b><span>10:30–10:35 AM inclusive</span></article><article><i>!</i><small>DELAYED</small><b>{delayed}</b><span>After 10:35 AM</span></article></div>
      {!workingDaysLoading && workingDayConfiguration && !workingDayConfiguration.configured && <p className="attendance-config-note">Working days are not configured for {month}. Ask an administrator to set this month’s calendar.</p>}
      <article className="portal-card attendance-recent"><div><h2>Attendance activity</h2><p>Sorted newest first · {monthLabel}</p></div>{monthlyRecords.length ? <div className="attendance-rows">{monthlyRecords.map(record => <div key={`${record.date}-${record.checkin}`}><span className="attendance-date">{new Date(`${record.date}T12:00:00`).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric"
            })}</span><span>{record.checkin}</span><span>{record.checkout || "No check-out"}</span><b className={`attendance-status attendance-status--${record.status === "Grace Time" ? "grace" : record.status.toLowerCase()}`}>{record.status}</b></div>)}</div> : <p className="attendance-empty">No attendance records for this month.</p>}</article>
      <article className="portal-card attendance-recent"><div><h2>Attendance correction requests</h2><p>Request a correction when a check-in or check-out is missing or incorrect.</p></div><form className="attendance-correction-request" onSubmit={submitCorrectionRequest}><label>Date<input type="date" value={requestDate} onChange={event => setRequestDate(event.target.value)} required /></label><label>Field<select value={requestField} onChange={event => setRequestField(event.target.value)}><option value="checkIn">Check-in</option><option value="checkOut">Check-out</option></select></label><label>Requested time<input type="time" value={requestedTime} onChange={event => setRequestedTime(event.target.value)} required /></label><label className="attendance-correction-reason">Reason<textarea value={requestReason} onChange={event => setRequestReason(event.target.value)} maxLength="1000" required /></label><button className="portal-button-primary">Submit request</button></form>{requestMessage && <p role="status">{requestMessage}</p>}{correctionRequests.filter(item => item.workDate?.startsWith(month)).map(item => <p key={item._id || item.id}>{item.workDate} · {item.status}{item.status === "Rejected" && item.reviewReason ? ` · ${item.reviewReason}` : ""}</p>)}</article>
      <p className="portal-disclaimer">Attendance status follows your organization&apos;s policy. A missing record does not imply an absence.</p>
    </section>;
}
