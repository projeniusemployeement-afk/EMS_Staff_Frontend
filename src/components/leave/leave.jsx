import { useState } from "react";
import "./leave.css";

const permissionTimes = Array.from({ length: 96 }, (_, index) => {
  const hours = Math.floor(index / 4);
  const minutes = (index % 4) * 15;
  const suffix = hours < 12 ? "AM" : "PM";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
});
const timeValue = value => { const match = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(value); return match ? (Number(match[1]) % 12 + (match[3] === "PM" ? 12 : 0)) * 60 + Number(match[2]) : -1; };

export default function Leave({ leaveRequests = [], onLeaveRequest }) {
  const [type, setType] = useState("Annual leave");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState("Full Day");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    if (!start || !end || end < start || reason.trim().length < 8 || (type === "Permission" && (!startTime || !endTime || timeValue(endTime) <= timeValue(startTime))) || (type !== "Permission" && duration !== "Full Day" && start !== end)) {
      setMessage(type === "Permission" && (!startTime || !endTime || timeValue(endTime) <= timeValue(startTime)) ? "Enter valid permission times. End time must be later than start time." : duration !== "Full Day" && start !== end ? "Half-day leave must cover one date." : "Choose valid dates and add a reason of at least 8 characters.");
      return;
    }
    const overlap = leaveRequests.some(request => {
      if (["Rejected", "Cancelled"].includes(request.status) || start > request.end || end < request.start) return false;
      if (type === "Permission" && request.type?.toLowerCase() === "permission" && start === request.start && end === request.end) return timeValue(startTime) < timeValue(request.endTime) && timeValue(endTime) > timeValue(request.startTime);
      return !(start === end && request.start === start && request.end === end && duration !== "Full Day" && request.duration !== "Full Day" && duration !== request.duration);
    });
    if (overlap) { setMessage("These dates overlap an existing pending or active request. Review leave history and choose different dates."); return; }
    setSubmitting(true);
    try {
      const saved = await onLeaveRequest?.({ type, start, end, reason: reason.trim(), duration, startTime, endTime });
      if (!saved) { setMessage("The request could not be submitted. Please try again."); return; }
      setMessage("Request submitted for review."); setStart(""); setEnd(""); setReason(""); setDuration("Full Day"); setStartTime(""); setEndTime("");
    } catch (error) { setMessage(error.message || "The request could not be submitted. Please try again."); }
    finally { setSubmitting(false); }
  }

  return <section className="staff-leave">
    <header className="portal-page-heading"><span className="portal-eyebrow">TIME AWAY</span><h1>Request leave</h1><p>Share your time-off plans with your team.</p></header>
    <div className="leave-layout"><form className="portal-card leave-form" onSubmit={submit}>
      <h2>Leave details</h2><p>Fields marked required are needed to submit your request.</p>
      <label>Leave type<select value={type} onChange={event => { setType(event.target.value); if (event.target.value === "Permission") setDuration("Full Day"); }}>{["Annual leave", "Sick leave", "Personal leave", "Unpaid leave", "Permission"].map(value => <option key={value}>{value}</option>)}</select></label>
      {type === "Permission" ? <><label>Permission date<input type="date" value={start} onChange={event => { setStart(event.target.value); setEnd(event.target.value); }} required /></label><div className="leave-dates"><label>Start time<select value={startTime} onChange={event => setStartTime(event.target.value)} required><option value="">Select time</option>{permissionTimes.map(value => <option key={value}>{value}</option>)}</select></label><label>End time<select value={endTime} onChange={event => setEndTime(event.target.value)} required><option value="">Select time</option>{permissionTimes.filter(value => !startTime || timeValue(value) > timeValue(startTime)).map(value => <option key={value}>{value}</option>)}</select></label></div></> : <>
        <label>Duration<select value={duration} onChange={event => { setDuration(event.target.value); if (event.target.value !== "Full Day" && start) setEnd(start); }}><option>Full Day</option><option>First Half</option><option>Second Half</option></select></label>
        <div className="leave-dates"><label>Start date<input type="date" value={start} onChange={event => { setStart(event.target.value); if (duration !== "Full Day") setEnd(event.target.value); }} required /></label><label>End date<input type="date" min={start || undefined} value={end} onChange={event => setEnd(event.target.value)} required disabled={duration !== "Full Day"} /></label></div>
      </>}
      <label>Reason<textarea rows="4" value={reason} onChange={event => setReason(event.target.value)} placeholder="Add a short note for your request…" required minLength="8" /></label>
      {message && <p className="leave-message" role="status">{message} {message === "Request submitted for review." && <a href="/leave-history" data-app-link>View leave history →</a>}</p>}
      <button className="portal-button-primary" disabled={submitting}>{submitting ? "Submitting…" : "Submit request →"}</button>
    </form></div>
  </section>;
}
