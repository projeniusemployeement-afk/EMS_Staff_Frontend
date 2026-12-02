import { useEffect, useMemo, useState } from "react";
import "./dashboard.css";
import { dateKeyInTimeZone } from "../../dateTime.js";
import { getOrganizationGreeting } from "../../greeting.js";

const links = [["View attendance", "/attendance", "▦"], ["My Attendance Summary", "/attendance-summary", "◷"], ["Request leave", "/leave", "+"], ["Leave History", "/leave-history", "≡"], ["Daily Work Report", "/daily-work-report", "▤"], ["View Calendar", "/calendar", "▣"]];
const categoryIcon = { leave: "L", calendar: "C", attendance: "A", employee: "E", work_suggestion: "W", system: "i" };

export default function Dashboard({ employee, records = [], organizationTimeZone = "Asia/Kolkata", events = [], notifications = [], onRefreshTodayAttendance, onLoadCheckInEligibility }) {
  const [now, setNow] = useState(new Date());
  const [eligibility, setEligibility] = useState(null);
  const [eligibilityError, setEligibilityError] = useState("");
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [todayError, setTodayError] = useState("");
  const todayKey = dateKeyInTimeZone(now, organizationTimeZone);
  const employeeName = typeof employee?.name === "string" ? employee.name : "";
  const safeRecords = Array.isArray(records) ? records : [];
  const safeEvents = Array.isArray(events) ? events : [];
  const safeNotifications = Array.isArray(notifications) ? notifications : [];

  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    let active = true;
    setEligibility(null);
    const refreshEligibility = async () => {
      try {
        if (!onLoadCheckInEligibility) throw new Error("Attendance eligibility is unavailable.");
        const value = await onLoadCheckInEligibility();
        if (active) { setEligibility(value && typeof value === "object" ? value : null); setEligibilityError(""); }
      } catch (error) {
        if (active) { setEligibility(null); setEligibilityError(error.message || "Today’s attendance status could not be confirmed."); }
      }
    };
    refreshEligibility();
    const timer = window.setInterval(refreshEligibility, 30000);
    window.addEventListener("focus", refreshEligibility);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refreshEligibility); };
  }, [todayKey, onLoadCheckInEligibility]);

  const todayRecord = safeRecords.find(record => record && record.date === todayKey);
  const policy = eligibility?.date === todayKey ? eligibility : null;
  const policyStatus = policy?.status || "";
  const attendanceStatuses = ["Present", "Grace Time", "Delayed"];
  const checkedIn = policy ? attendanceStatuses.includes(policyStatus) : attendanceStatuses.includes(todayRecord?.status);
  const approvedLeave = policy ? policyStatus === "Leave" : todayRecord?.status === "Leave";
  const absent = policy ? policyStatus === "Absent" : todayRecord?.status === "Absent";
  const holiday = policyStatus === "Holiday";
  const nonWorkingDay = policyStatus === "Non-working day";
  const calendarNotConfigured = policyStatus === "Not Configured";
  const deadlineNotConfigured = policyStatus === "Deadline Not Configured";
  const checkoutTime = policy ? formatClock(policy.checkout) || (checkedIn ? todayRecord?.checkout : "") : todayRecord?.checkout;
  const checkinTime = policy ? formatClock(policy.checkin) || (checkedIn ? todayRecord?.checkin : "") : todayRecord?.checkin;
  const workdayComplete = checkedIn && Boolean(checkoutTime);
  const greeting = getOrganizationGreeting(now, organizationTimeZone);
  const firstName = employeeName.split(" ")[0] || "there";
  const upcomingEvents = useMemo(() => safeEvents.filter(event => event && String(event.status || "").toLowerCase() === "published" && typeof event.endDate === "string" && event.endDate >= todayKey).sort((a, b) => String(a.startDate || "").localeCompare(String(b.startDate || ""))).slice(0, 3), [safeEvents, todayKey]);
  const recentNotifications = useMemo(() => [...safeNotifications].filter(Boolean).sort((a, b) => String(b.createdAt || b.time || "").localeCompare(String(a.createdAt || a.time || ""))).slice(0, 3), [safeNotifications]);

  async function refreshToday() {
    if (attendanceLoading) return;
    setAttendanceLoading(true); setTodayError("");
    try {
      const [policyResult] = await Promise.all([
        onLoadCheckInEligibility?.(),
        onRefreshTodayAttendance?.()
      ]);
      setEligibility(policyResult);
      setEligibilityError("");
    }
    catch (error) { setTodayError(error.message || "Today’s attendance could not be refreshed."); }
    finally { setAttendanceLoading(false); }
  }

  const checkInOpen = policy?.checkInOpen === true;
  const stateTitle = absent ? "You’re marked as absent"
    : approvedLeave ? "You’re on approved leave"
      : holiday ? "Today is a company holiday"
        : nonWorkingDay ? "Today is a non-working day"
            : calendarNotConfigured ? "Attendance calendar not configured"
              : deadlineNotConfigured ? "Check-in deadline not configured"
            : checkedIn ? workdayComplete ? "Your workday is complete" : "You’re checked in"
              : policy ? "Not checked in yet" : "Checking attendance status…";
  const stateMessage = absent ? "You have been marked absent. Check-in is no longer available for today."
    : approvedLeave ? "Your leave request is approved for today."
      : holiday ? `Check-in is unavailable today${policy?.holidayTitle ? `: ${policy.holidayTitle}` : "."}`
        : nonWorkingDay ? "Check-in is unavailable on this configured non-working day."
          : calendarNotConfigured ? "Working days are not configured for this month. Contact your administrator."
            : deadlineNotConfigured ? "Your organization has not configured a check-in deadline. Contact your administrator."
            : checkedIn ? `Check-in ${checkinTime || "recorded"}${checkoutTime ? ` · Check-out ${checkoutTime}` : " · Remember to check out when you finish."}`
              : checkInOpen ? "Check in securely with your live photo and location."
                : policy ? `Check-in is unavailable${policy.cutoffTime ? ` after ${policy.cutoffTime}` : ""}. Contact your administrator if you need help.`
                  : "Checking your attendance and today’s check-in availability.";
  const statusTone = absent ? "is-absent" : approvedLeave ? "is-leave" : holiday || nonWorkingDay ? "is-nonworking" : checkedIn ? "is-checked-in" : "";
  return <section className="staff-dashboard">
    <header className="dash-welcome"><div className="dash-welcome-copy"><span className="portal-eyebrow">{now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: organizationTimeZone }).toUpperCase()}</span><h1>{greeting}, {firstName}!</h1><p>Welcome back! Here’s your workday at a glance.</p></div>{employee?.profilePhotoUrl ? <img className="dash-welcome-photo" src={employee.profilePhotoUrl} alt={`${employeeName || "Employee"} profile`} /> : <span className="dash-welcome-avatar" aria-hidden="true">{firstName.slice(0, 1).toUpperCase()}</span>}</header>

    <article className={`dash-card dash-attendance-action ${statusTone}`}><div className="dash-action-copy"><span className="portal-eyebrow">TODAY’S ATTENDANCE</span><div className="dash-attendance-state"><span className="dash-attendance-state-icon" aria-hidden="true">{absent ? "!" : approvedLeave || checkedIn ? "✓" : holiday || nonWorkingDay ? "–" : "•"}</span><h2>{stateTitle}</h2></div><p>{stateMessage}</p>{(todayError || eligibilityError) && <p className="dash-inline-error" role="alert">{todayError || eligibilityError}</p>}<button type="button" className="dash-refresh-button" onClick={refreshToday} disabled={attendanceLoading}>{attendanceLoading ? "Refreshing…" : "Refresh status"}</button></div><div className="dash-action-buttons">{checkInOpen && !checkedIn && <a className="dash-primary" href="/checkin" data-app-link title="Continue to secure check-in">Check In</a>}{checkedIn && !checkoutTime && <a className="dash-primary" href="/checkout" data-app-link>Check Out</a>}{workdayComplete && <span className="dash-complete-pill">Completed</span>}{!policy && !checkedIn && !absent && !approvedLeave && <button type="button" className="dash-primary is-disabled" disabled>{eligibilityError ? "Check-in unavailable" : "Checking…"}</button>}{(checkInOpen || checkedIn) && <small>Attendance requires the existing photo and location verification.</small>}</div></article>

    <section className="dash-section" aria-labelledby="dash-quick-title"><div className="dash-section-heading"><h2 id="dash-quick-title">Quick actions</h2></div><nav className="dash-quick-grid" aria-label="Quick actions">{links.map(([label, href, icon]) => <a href={href} data-app-link key={href}><i aria-hidden="true">{icon}</i><span>{label}</span><b aria-hidden="true">→</b></a>)}</nav></section>

    <div className="dash-home-sections"><article className="dash-card"><div className="dash-card-title"><span>RECENT NOTIFICATIONS</span><a href="/notifications" data-app-link>View all →</a></div>{recentNotifications.length ? <div className="dash-home-list">{recentNotifications.map(item => <div className="dash-home-row dash-notice-row" key={item.id}><i aria-hidden="true">{categoryIcon[item.kind] || "i"}</i><div><b>{item.title}</b><small>{item.body}</small><time>{item.time ? new Date(item.time).toLocaleString() : ""}</time></div></div>)}</div> : <div className="dash-home-empty dash-empty-state"><span aria-hidden="true">✓</span><b>You’re all caught up</b><small>No recent notifications.</small></div>}</article>
      <article className="dash-card"><div className="dash-card-title"><span>UPCOMING EVENTS</span><a href="/calendar" data-app-link>Open calendar →</a></div>{upcomingEvents.length ? <div className="dash-home-list">{upcomingEvents.map(event => <div className="dash-home-row" key={event.id}><b>{event.title}</b><small>{event.startDate} · {event.allDay ? "All day" : event.startTime || "Time to be announced"}</small>{event.description && <p>{event.description}</p>}</div>)}</div> : <div className="dash-home-empty dash-empty-state"><span aria-hidden="true">▣</span><b>No upcoming events</b><small>Published calendar events will appear here.</small></div>}</article></div>
    <p className="portal-disclaimer">Your attendance and calendar information is loaded from the shared ProJenius services.</p>
  </section>;
}

function formatClock(value) {
  if (typeof value !== "string") return "";
  const match = value.match(/^(\d{2}):(\d{2})(?::\d{2})?$/);
  if (!match) return value;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? "PM" : "AM"}`;
}
