import { useState } from "react";
import Modal from "../common/modal/modal.jsx";
import "./leave-history.css";

function formatDate(value, options) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", options);
}

export default function LeaveHistory({ leaveRequests = [], onCancelLeave }) {
  const [requestToCancel, setRequestToCancel] = useState(null);
  const [cancellingId, setCancellingId] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [cancelError, setCancelError] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const pending = leaveRequests.filter(item => item.status === "Pending").length;

  async function confirmCancellation() {
    if (!requestToCancel || !onCancelLeave || cancellingId) return;
    setCancellingId(requestToCancel.id);
    try {
      const result = await onCancelLeave(requestToCancel.id, cancelReason);
      if (result?.ok) {
        setRequestToCancel(null);
        setCancelError("");
        setFeedback({ ok: true, message: "Your leave request was cancelled." });
      } else {
        setCancelError(result?.message || "This leave request could not be cancelled.");
      }
    } catch (error) {
      setCancelError(error.message || "This leave request could not be cancelled.");
    } finally {
      setCancellingId("");
    }
  }

  return <section className="staff-leave-history">
    <header className="portal-page-heading"><span className="portal-eyebrow">TIME AWAY</span><h1>Leave history</h1><p>Review your submitted requests and their current status.</p></header>
    <div className="leave-history-summary"><div className="leave-history-stat-card"><small>REQUESTS</small><b>{leaveRequests.length}</b></div><div className="leave-history-stat-card"><small>UNDER REVIEW</small><b>{pending}</b></div></div>
    {feedback && <p className={`leave-history-feedback ${feedback.ok ? "is-success" : "is-error"}`} role={feedback.ok ? "status" : "alert"}>{feedback.message}</p>}
    {leaveRequests.length ? <div className="leave-history-list">{leaveRequests.map((item, index) => <article key={item.id || `${item.start}-${item.end}-${index}`} className="portal-card">
      <div className="leave-history-head"><div><span className="leave-history-kind">{item.type}</span><h2>{formatDate(item.start, { month: "short", day: "numeric" })} – {formatDate(item.end, { month: "short", day: "numeric", year: "numeric" })}</h2></div><span className={`leave-history-status is-${String(item.status).toLowerCase()}`}>{item.status}</span></div>
      <p>{item.reason}</p><small>Submitted {item.submittedAt ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(item.submittedAt)) : "date unavailable"} · {item.days ?? Math.max(1, Math.round((new Date(`${item.end}T12:00:00`) - new Date(`${item.start}T12:00:00`)) / 86400000) + 1)} day(s) · {item.duration || "Full Day"}{item.reviewedAt ? ` · Reviewed ${formatDate(item.reviewedAt.slice(0, 10), { month: "short", day: "numeric", year: "numeric" })}` : ""}{item.rejectionReason ? ` · Reason: ${item.rejectionReason}` : ""}</small>
      {item.status === "Pending" && <button type="button" className="leave-history-cancel" onClick={() => { setFeedback(null); setCancelError(""); setRequestToCancel(item); }}>Cancel request</button>}
      {item.status === "Approved" && <><small>Cancellation {item.cancellationStatus || "None"}{item.cancellationStatus === "Rejected" && item.cancellationRejectionReason ? ` · ${item.cancellationRejectionReason}` : ""}</small>{item.cancellationStatus !== "Pending" && <button type="button" className="leave-history-cancel" onClick={() => { setFeedback(null); setCancelError(""); setCancelReason(""); setRequestToCancel(item); }}>Request cancellation</button>}</>}
    </article>)}</div> : <div className="portal-card leave-history-empty">You have not submitted any leave requests yet.</div>}
    <a className="leave-history-link" href="/leave" data-app-link>+ Submit a leave request</a>
    <Modal open={Boolean(requestToCancel)} title={requestToCancel?.status === "Approved" ? "Request leave cancellation?" : "Cancel leave request?"} onClose={() => !cancellingId && setRequestToCancel(null)} actions={<><button type="button" className="portal-button-secondary" onClick={() => setRequestToCancel(null)} disabled={Boolean(cancellingId)}>Keep request</button><button type="button" className="portal-button-primary" disabled={Boolean(cancellingId) || (requestToCancel?.status === "Approved" && cancelReason.trim().length < 3)} onClick={confirmCancellation}>{cancellingId ? "Submitting…" : requestToCancel?.status === "Approved" ? "Request cancellation" : "Confirm cancellation"}</button></>}>
      {requestToCancel && <><p>{requestToCancel.status === "Approved" ? "Ask an administrator to cancel your approved leave for" : "Cancel your pending"} {requestToCancel.type.toLowerCase()} request for {formatDate(requestToCancel.start, { month: "long", day: "numeric", year: "numeric" })}{requestToCancel.end !== requestToCancel.start ? ` through ${formatDate(requestToCancel.end, { month: "long", day: "numeric", year: "numeric" })}` : ""}?</p>{requestToCancel.status === "Approved" && <label>Cancellation reason<textarea value={cancelReason} onChange={event => setCancelReason(event.target.value)} required minLength={3} /></label>}{cancelError && <p className="leave-history-feedback is-error" role="alert">{cancelError}</p>}</>}
    </Modal>
  </section>;
}
