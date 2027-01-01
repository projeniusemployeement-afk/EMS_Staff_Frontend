import { useEffect, useMemo, useState } from "react";
import "./dashboard.css";
import { dateKeyInTimeZone } from "../../dateTime.js";
import { getOrganizationGreeting } from "../../greeting.js";

const links = [["View attendance", "/attendance", "▦"], ["My Attendance Summary", "/attendance-summary", "◷"], ["Request leave", "/leave", "+"], ["Leave History", "/leave-history", "≡"], ["Daily Work Report", "/daily-work-report", "▤"], ["View Calendar", "/calendar", "▣"]];
const categoryIcon = { leave: "L", calendar: "C", attendance: "A", employee: "E", work_suggestion: "W", system: "i" };

function formatNotificationTime(item, timeZone) {
  const value = item.createdAt || item.time;
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return null;
  return { value: date.toISOString(), label: new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone }).format(date) };
}

function formatEventDate(event) {
  const format = value => {
    if (!value) return "Date not specified";
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(date);
  };
  const start = format(event.startDate);
  return event.endDate && event.endDate !== event.startDate ? `${start} – ${format(event.endDate)}` : start;
}

function formatEventTime(event) {
  if (event.allDay) return "All day";
  const start = formatClock(event.startTime);
  const end = formatClock(event.endTime);
  return start && end ? `${start} – ${end}` : start || end || "Time to be announced";
}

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

    <div className="dash-home-sections">
      <article className="dash-card dash-home-panel">
        <header className="dash-home-panel-heading"><h2>Upcoming events</h2><a href="/calendar" data-app-link>Open calendar <span aria-hidden="true">→</span></a></header>
        {upcomingEvents.length ? <div className="dash-home-list">{upcomingEvents.map(event => {
          const category = event.category === "Other" ? event.customCategory || "Other" : event.category || "Company";
          return <div className="dash-home-row dash-event-row" key={event.id}>
            <i className="dash-event-icon" aria-hidden="true">{categoryIcon[String(event.category || "calendar").toLowerCase()] || "C"}</i>
            <div className="dash-home-row-copy">
              <div className="dash-home-row-heading"><b>{event.title || "Calendar event"}</b><span className="dash-event-category">{category}</span></div>
              <div className="dash-event-meta"><time dateTime={event.startDate || undefined}>{formatEventDate(event)}</time><span>{formatEventTime(event)}</span></div>
              {event.description && <p>{event.description}</p>}
            </div>
          </div>;
        })}</div> : <div className="dash-home-empty dash-empty-state"><span aria-hidden="true">▣</span><b>No upcoming events</b><small>Published calendar events will appear here.</small></div>}
      </article>
      <article className="dash-card dash-home-panel">
        <header className="dash-home-panel-heading"><h2>Recent notifications</h2><a href="/notifications" data-app-link>View all <span aria-hidden="true">→</span></a></header>
        {recentNotifications.length ? <div className="dash-home-list">{recentNotifications.map(item => {
          const sentAt = formatNotificationTime(item, organizationTimeZone);
          return <div className="dash-home-row dash-notice-row" key={item.id}>
            <i className="dash-notice-icon" aria-hidden="true">{categoryIcon[item.kind] || "i"}</i>
            <div className="dash-home-row-copy">
              <div className="dash-home-row-heading"><b>{item.title || "Notification"}</b>{sentAt && <time dateTime={sentAt.value}>{sentAt.label}</time>}</div>
              {item.body && <small>{item.body}</small>}
            </div>
          </div>;
        })}</div> : <div className="dash-home-empty dash-empty-state"><span aria-hidden="true">✓</span><b>You’re all caught up</b><small>No recent notifications.</small></div>}
      </article>
    </div>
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
