import { useEffect, useState } from "react";
import "./daily-work-report.css";
import { getWorkReportWindow } from "../../workReportWindows.js";
import { staffApi } from "../../api.js";

function formatDate(date) {
  if (!date) return "Date unavailable";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function formatTimestamp(value, timeZone) {
  if (!value) return "Not submitted yet";
  return `Submitted ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value))} IST`;
}

export default function DailyWorkReport({ employee, organizationTimeZone = "Asia/Kolkata", workReport: updates, workReportDate, onSubmitMorningUpdate, onSubmitEveningUpdate, onLoadWorkUpdateHistory, onMarkWorkSuggestionRead }) {
  const [morningMessage, setMorningMessage] = useState("");
  const [eveningMessage, setEveningMessage] = useState("");
  const [history, setHistory] = useState([]);
  const [historyError, setHistoryError] = useState("");
  const [saving, setSaving] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [morningEdited, setMorningEdited] = useState(false);
  const [eveningEdited, setEveningEdited] = useState(false);
  const [viewedSuggestionIds, setViewedSuggestionIds] = useState(() => new Set());
  const [now, setNow] = useState(() => new Date());
  const [submissionSettings, setSubmissionSettings] = useState(null);
  const [settingsError, setSettingsError] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    let loading = false;
    const loadSettings = async () => {
      if (loading) return;
      loading = true;
      try {
        const result = await staffApi.request("/settings");
        if (active) { setSubmissionSettings(result && typeof result === "object" ? result : null); setSettingsError(""); }
      } catch (error) { if (active) setSettingsError(error.message || "Submission timings could not be loaded."); }
      finally { loading = false; }
    };
    loadSettings();
    const timer = window.setInterval(loadSettings, 60000);
    window.addEventListener("focus", loadSettings);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", loadSettings); };
  }, []);

  useEffect(() => {
    if (!morningEdited) setMorningMessage(updates?.morningUpdate || "");
    if (!eveningEdited) setEveningMessage(updates?.eveningUpdate || "");
  }, [updates?.id, updates?.updatedAt, updates?.morningUpdate, updates?.eveningUpdate]);

  useEffect(() => {
    let active = true;
    onLoadWorkUpdateHistory().then(items => { if (active) setHistory((items || []).filter(item => item.workDate !== workReportDate)); })
      .catch(error => { if (active) setHistoryError(error.message || "Previous updates could not be loaded."); });
    return () => { active = false; };
  }, [onLoadWorkUpdateHistory, workReportDate]);

  const suggestions = [...(updates?.suggestions || []), ...history.flatMap(item => item.suggestions || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  useEffect(() => {
    let active = true;
    const unread = suggestions.filter(suggestion => !suggestion.readAt && !viewedSuggestionIds.has(suggestion.id));
    if (unread.length && onMarkWorkSuggestionRead) {
      Promise.all(unread.map(async suggestion => {
        try {
          await onMarkWorkSuggestionRead(suggestion.id);
          if (active) setViewedSuggestionIds(current => new Set([...current, suggestion.id]));
        } catch { /* Keep the new indicator until the read state can be saved. */ }
      }));
    }
    return () => { active = false; };
  }, [suggestions.map(item => `${item.id}:${item.readAt || "new"}`).join("|"), onMarkWorkSuggestionRead]);

  async function submitUpdate(type) {
    const message = type === "morning" ? morningMessage : eveningMessage;
    setSaving(type);
    setFeedback(null);
    const result = await (type === "morning" ? onSubmitMorningUpdate : onSubmitEveningUpdate)(message);
    setSaving("");
    if (result?.ok) {
      if (type === "morning") setMorningEdited(false);
      else setEveningEdited(false);
    }
    setFeedback(result?.ok
      ? { ok: true, text: `${type === "morning" ? "Morning" : "Evening"} update submitted successfully.` }
      : { ok: false, text: result?.message || "Your update could not be submitted." });
  }

  function section(type, title, description, value, setValue, submittedAt) {
    const label = `${type === "morning" ? "Morning" : "Evening"} update`;
    const submitted = submittedAt || ((type === "morning" ? updates?.morningUpdate : updates?.eveningUpdate) ? updates?.updatedAt : null);
    const savedAt = submittedAt || submitted;
    const windowState = getWorkReportWindow(type, workReportDate, submitted, now, submissionSettings);
    const windowPrefix = `${type}Update`;
    const configuredStart = submissionSettings?.[`${windowPrefix}StartTime`];
    const configuredEnd = submissionSettings?.[`${windowPrefix}EndTime`];
    const configuredWindow = submissionSettings?.[`${windowPrefix}Enabled`] && configuredStart && configuredEnd ? `${configuredStart}–${configuredEnd} IST` : "Disabled or not configured";
    return <section className="daily-update-card portal-card" aria-labelledby={`${type}-update-title`}>
      <header><div><span className="portal-eyebrow">{formatDate(workReportDate)}</span><h2 id={`${type}-update-title`}>{title}</h2><p>{description}</p></div><span className={`daily-update-status ${submitted ? "is-submitted" : ""}`}>{formatTimestamp(savedAt, organizationTimeZone)}</span></header>
      <p className="daily-update-configured-window">Configured submission window: {configuredWindow}</p>
      <p className={`daily-update-window${windowState.canSubmit ? " is-open" : ""}`} role="status">{windowState.message}</p>
      <label htmlFor={`${type}-update-message`}>{label}<textarea id={`${type}-update-message`} maxLength={5000} value={value} readOnly={!windowState.canSubmit} onChange={event => { setValue(event.target.value); if (type === "morning") setMorningEdited(true); else setEveningEdited(true); }} placeholder={type === "morning" ? "What are you planning to work on today?" : "What work have you completed today?"} /></label>
      <footer><small>{value.length}/5,000 characters</small><button className="portal-button-primary" type="button" disabled={!windowState.canSubmit || !value.trim() || Boolean(saving)} onClick={() => submitUpdate(type)}>{saving === type ? "Submitting…" : submitted ? "Submitted" : "Submit Update"}</button></footer>
    </section>;
  }

  return <main className="staff-daily-work-report">
    <header className="portal-page-heading"><span className="portal-eyebrow">DAILY UPDATES</span><h1>Daily Work Report</h1><p>Share one short update in the morning and one at the end of your day.</p></header>
    {feedback && <p className={`daily-update-feedback ${feedback.ok ? "is-success" : "is-error"}`} role={feedback.ok ? "status" : "alert"}>{feedback.text}</p>}
    {settingsError && <p className="daily-update-feedback is-error" role="alert">{settingsError}</p>}
    <div className="daily-update-grid">
      {section("morning", "Morning Update", "What are you planning to work on today?", morningMessage, setMorningMessage, updates?.morningSubmittedAt)}
      {section("evening", "Evening Update", "What work have you completed today?", eveningMessage, setEveningMessage, updates?.eveningSubmittedAt)}
    </div>
    <section className="daily-update-suggestions portal-card" aria-labelledby="daily-update-suggestions-title">
      <header><div><span className="portal-eyebrow">ADMIN GUIDANCE</span><h2 id="daily-update-suggestions-title">Admin Work Suggestions</h2><p>Work guidance shared with you by your administrators.</p></div></header>
      {suggestions.length ? <div className="daily-update-suggestion-list">{suggestions.map(suggestion => {
        const isNew = !suggestion.readAt && !viewedSuggestionIds.has(suggestion.id);
        return <article className={isNew ? "is-new" : ""} key={suggestion.id}>
          <div className="daily-suggestion-meta"><strong>{suggestion.adminName || "Administrator"}</strong>{isNew && <span>New</span>}</div>
          <p>{suggestion.message}</p>
          <small>For {formatDate(suggestion.workDate || updates?.workDate || history.find(item => item.suggestions?.some(entry => entry.id === suggestion.id))?.workDate)} · {formatTimestamp(suggestion.createdAt, organizationTimeZone)}</small>
        </article>;
      })}</div> : <p className="daily-update-empty">No work suggestions have been sent to you yet.</p>}
    </section>
    <section className="daily-update-history portal-card" aria-labelledby="daily-update-history-title"><header><div><span className="portal-eyebrow">YOUR PREVIOUS UPDATES</span><h2 id="daily-update-history-title">Update history</h2><p>{employee?.name || "Your"} daily messages, grouped by work date.</p></div></header>
      {historyError && <p className="daily-update-feedback is-error" role="alert">{historyError}</p>}
      {history.length ? <div className="daily-update-history-list">{history.map(item => <article key={item.id}><h3>{formatDate(item.workDate)}</h3><div><b>Morning Update</b><p>{item.morningUpdate || "Not submitted"}</p><small>{formatTimestamp(item.morningSubmittedAt, organizationTimeZone)}</small></div><div><b>Evening Update</b><p>{item.eveningUpdate || "Not submitted"}</p><small>{formatTimestamp(item.eveningSubmittedAt, organizationTimeZone)}</small></div></article>)}</div> : !historyError && <p className="daily-update-empty">No previous daily updates have been submitted.</p>}
    </section>
  </main>;
}
