import { useState } from "react";
import "./leave.css";

function normalizePermissionTime(value) {
  const match = /^\s*(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)\s*$/i.exec(String(value || ""));
  return match ? `${String(Number(match[1])).padStart(2, "0")}:${match[2]} ${match[3].toUpperCase()}` : "";
}
const timeValue = value => {
  const normalized = normalizePermissionTime(value);
  const match = /^(\d{2}):(\d{2}) (AM|PM)$/.exec(normalized);
  return match ? (Number(match[1]) % 12 + (match[3] === "PM" ? 12 : 0)) * 60 + Number(match[2]) : -1;
};

export default function Leave({ leaveRequests = [], onLeaveRequest }) {
  const [type, setType] = useState("Annual leave");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState("Full Day");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [timeTouched, setTimeTouched] = useState({ start: false, end: false });
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const normalizedStartTime = normalizePermissionTime(startTime);
  const normalizedEndTime = normalizePermissionTime(endTime);
  const startTimeError = timeTouched.start ? (!startTime.trim() ? "Enter a start time." : !normalizedStartTime ? "Use a 12-hour time, such as 09:30 AM." : "") : "";
  const endTimeError = timeTouched.end ? (!endTime.trim() ? "Enter an end time." : !normalizedEndTime ? "Use a 12-hour time, such as 11:30 AM." : normalizedStartTime && normalizedEndTime && timeValue(normalizedEndTime) <= timeValue(normalizedStartTime) ? "End time must be later than start time." : "") : "";

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    if (type === "Permission") {
      setTimeTouched({ start: true, end: true });
      if (!normalizedStartTime || !normalizedEndTime || timeValue(normalizedEndTime) <= timeValue(normalizedStartTime)) return;
    }
    if (!start || !end || end < start || reason.trim().length < 8 || (type !== "Permission" && duration !== "Full Day" && start !== end)) {
      setMessage(duration !== "Full Day" && start !== end ? "Half-day leave must cover one date." : "Choose valid dates and add a reason of at least 8 characters.");
      return;
    }
    const overlap = leaveRequests.some(request => {
      if (["Rejected", "Cancelled"].includes(request.status) || start > request.end || end < request.start) return false;
      if (type === "Permission" && request.type?.toLowerCase() === "permission" && start === request.start && end === request.end) return timeValue(normalizedStartTime) < timeValue(request.endTime) && timeValue(normalizedEndTime) > timeValue(request.startTime);
      return !(start === end && request.start === start && request.end === end && duration !== "Full Day" && request.duration !== "Full Day" && duration !== request.duration);
    });
    if (overlap) { setMessage("These dates overlap an existing pending or active request. Review leave history and choose different dates."); return; }
    setSubmitting(true);
    try {
      const saved = await onLeaveRequest?.({ type, start, end, reason: reason.trim(), duration, startTime: type === "Permission" ? normalizedStartTime : "", endTime: type === "Permission" ? normalizedEndTime : "" });
      if (!saved) { setMessage("The request could not be submitted. Please try again."); return; }
      setMessage("Request submitted for review."); setStart(""); setEnd(""); setReason(""); setDuration("Full Day"); setStartTime(""); setEndTime(""); setTimeTouched({ start: false, end: false });
    } catch (error) { setMessage(error.message || "The request could not be submitted. Please try again."); }
    finally { setSubmitting(false); }
  }

  return <section className="staff-leave">
    <header className="portal-page-heading"><span className="portal-eyebrow">TIME AWAY</span><h1>Request leave</h1><p>Share your time-off plans with your team.</p></header>
    <div className="leave-layout"><form className="portal-card leave-form" noValidate onSubmit={submit}>
      <h2>Leave details</h2><p>Fields marked required are needed to submit your request.</p>
      <label>Leave type<select value={type} onChange={event => { setType(event.target.value); setStartTime(""); setEndTime(""); setTimeTouched({ start: false, end: false }); if (event.target.value === "Permission") setDuration("Full Day"); }}>{["Annual leave", "Sick leave", "Personal leave", "Unpaid leave", "Permission"].map(value => <option key={value}>{value}</option>)}</select></label>
      {type === "Permission" ? <><label>Permission date<input type="date" value={start} onChange={event => { setStart(event.target.value); setEnd(event.target.value); }} required /></label><div className="leave-dates leave-permission-times"><label className={startTimeError ? "has-error" : ""}>Start time<input type="text" inputMode="text" autoCapitalize="characters" autoComplete="off" spellCheck="false" maxLength="10" value={startTime} onChange={event => { setStartTime(event.target.value); setMessage(""); }} onBlur={() => setTimeTouched(current => ({ ...current, start: true }))} placeholder="09:30 AM" aria-invalid={Boolean(startTimeError)} aria-describedby={startTimeError ? "permission-start-hint permission-start-error" : "permission-start-hint"} required /><small id="permission-start-hint" className="leave-time-hint">Enter time in 12-hour format (e.g. 09:30 AM).</small>{startTimeError && <small id="permission-start-error" className="leave-field-error" role="alert">{startTimeError}</small>}</label><label className={endTimeError ? "has-error" : ""}>End time<input type="text" inputMode="text" autoCapitalize="characters" autoComplete="off" spellCheck="false" maxLength="10" value={endTime} onChange={event => { setEndTime(event.target.value); setMessage(""); }} onBlur={() => setTimeTouched(current => ({ ...current, end: true }))} placeholder="11:30 AM" aria-invalid={Boolean(endTimeError)} aria-describedby={endTimeError ? "permission-end-hint permission-end-error" : "permission-end-hint"} required /><small id="permission-end-hint" className="leave-time-hint">Enter time in 12-hour format (e.g. 11:30 AM).</small>{endTimeError && <small id="permission-end-error" className="leave-field-error" role="alert">{endTimeError}</small>}</label></div></> : <>
        <label>Duration<select value={duration} onChange={event => { setDuration(event.target.value); if (event.target.value !== "Full Day" && start) setEnd(start); }}><option>Full Day</option><option>First Half</option><option>Second Half</option></select></label>
        <div className="leave-dates"><label>Start date<input type="date" value={start} onChange={event => { setStart(event.target.value); if (duration !== "Full Day") setEnd(event.target.value); }} required /></label><label>End date<input type="date" min={start || undefined} value={end} onChange={event => setEnd(event.target.value)} required disabled={duration !== "Full Day"} /></label></div>
      </>}
      <label>Reason<textarea rows="4" value={reason} onChange={event => setReason(event.target.value)} placeholder="Add a short note for your request…" required minLength="8" /></label>
      {message && <p className="leave-message" role="status">{message} {message === "Request submitted for review." && <a href="/leave-history" data-app-link>View leave history →</a>}</p>}
      <button className="portal-button-primary" disabled={submitting}>{submitting ? "Submitting…" : "Submit request →"}</button>
    </form></div>
  </section>;
}
