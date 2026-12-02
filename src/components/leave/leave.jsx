import { useState } from "react";
import "./leave.css";
export default function Leave({
  leaveRequests = [],
  onLeaveRequest
}) {
  const [type, setType] = useState("Annual leave");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (!start || !end || end < start || reason.trim().length < 8) {
      setMessage("Choose valid dates and add a reason of at least 8 characters.");
      return;
    }
    const overlap = leaveRequests.some(request => !["Rejected", "Cancelled"].includes(request.status) && start <= request.end && end >= request.start);
    if (overlap) {
      setMessage("These dates overlap an existing pending or active request. Review leave history and choose different dates.");
      return;
    }
    const saved = await onLeaveRequest?.({
      id: `${Date.now()}`,
      type,
      start,
      end,
      reason: reason.trim(),
      submitted: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
      }),
      submittedAt: new Date().toISOString(),
      status: "Pending"
    });
    if (saved) {
      setMessage("Leave request submitted for review.");
      setStart("");
      setEnd("");
      setReason("");
    }
  }
  return <section className="staff-leave"><header className="portal-page-heading"><span className="portal-eyebrow">TIME AWAY</span><h1>Request leave</h1><p>Share your time-off plans with your team.</p></header><div className="leave-layout"><form className="portal-card leave-form" onSubmit={submit}><h2>Leave details</h2><p>Fields marked required are needed to submit your request.</p><label>Leave type<select value={type} onChange={event => setType(event.target.value)}><option>Annual leave</option><option>Sick leave</option><option>Personal leave</option><option>Unpaid leave</option></select></label><div className="leave-dates"><label>Start date<input type="date" value={start} onChange={event => setStart(event.target.value)} required /></label><label>End date<input type="date" min={start || undefined} value={end} onChange={event => setEnd(event.target.value)} required /></label></div><label>Reason<textarea rows="4" value={reason} onChange={event => setReason(event.target.value)} placeholder="Add a short note for your request…" required minLength="8" /></label>{message && <p className="leave-message" role="status">{message} {message === "Leave request submitted for review." && <a href="/leave-history" data-app-link>View leave history →</a>}</p>}<button className="portal-button-primary">Submit leave request →</button></form></div></section>;
}
