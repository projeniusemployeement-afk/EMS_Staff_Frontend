import { useState } from "react";
import "./leave.css";
export default function Leave({ leaveRequests = [], onLeaveRequest }) {
  const [type, setType] = useState("Annual leave");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState("Full Day");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (!start || !end || end < start || reason.trim().length < 8 || (duration !== "Full Day" && start !== end)) {
      setMessage(duration !== "Full Day" && start !== end ? "Half-day leave must cover one date." : "Choose valid dates and add a reason of at least 8 characters.");
      return;
    }
    const overlap = leaveRequests.some(request => !["Rejected", "Cancelled"].includes(request.status) && start <= request.end && end >= request.start && !(start === end && request.start === start && request.end === end && duration !== "Full Day" && request.duration !== "Full Day" && duration !== request.duration));
    if (overlap) { setMessage("These dates overlap an existing pending or active request. Review leave history and choose different dates."); return; }
    setSubmitting(true);
    try {
      const saved = await onLeaveRequest?.({ type, start, end, reason: reason.trim(), duration, status: "Pending" });
      if (saved) { setMessage("Leave request submitted for review."); setStart(""); setEnd(""); setReason(""); setDuration("Full Day"); }
    } finally { setSubmitting(false); }
  }
  return <section className="staff-leave"><header className="portal-page-heading"><span className="portal-eyebrow">TIME AWAY</span><h1>Request leave</h1><p>Share your time-off plans with your team.</p></header><div className="leave-layout"><form className="portal-card leave-form" onSubmit={submit}><h2>Leave details</h2><p>Fields marked required are needed to submit your request.</p><label>Leave type<select value={type} onChange={event => setType(event.target.value)}><option>Annual leave</option><option>Sick leave</option><option>Personal leave</option><option>Unpaid leave</option></select></label><label>Duration<select value={duration} onChange={event => { setDuration(event.target.value); if (event.target.value !== "Full Day" && start) setEnd(start); }}><option>Full Day</option><option>First Half</option><option>Second Half</option></select></label><div className="leave-dates"><label>Start date<input type="date" value={start} onChange={event => { setStart(event.target.value); if (duration !== "Full Day") setEnd(event.target.value); }} required /></label><label>End date<input type="date" min={start || undefined} value={end} onChange={event => setEnd(event.target.value)} required disabled={duration !== "Full Day"} /></label></div><label>Reason<textarea rows="4" value={reason} onChange={event => setReason(event.target.value)} placeholder="Add a short note for your request…" required minLength="8" /></label>{message && <p className="leave-message" role="status">{message} {message === "Leave request submitted for review." && <a href="/leave-history" data-app-link>View leave history →</a>}</p>}<button className="portal-button-primary" disabled={submitting}>{submitting ? "Submitting…" : "Submit leave request →"}</button></form></div></section>;
}
