import { useEffect, useRef, useState } from "react";
import "./daily-work-report.css";
import { getWorkReportSubmissionStatus, getWorkReportWindow } from "../../workReportWindows.js";
import { staffApi } from "../../api.js";
import { monthKeyInTimeZone } from "../../dateTime.js";

function formatDate(date) {
  if (!date) return "Date unavailable";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function formatTimestamp(value, timeZone = "Asia/Kolkata") {
  if (!value) return "Not submitted yet";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));
}

function formatTime(value, timeZone = "Asia/Kolkata") {
  return value ? new Intl.DateTimeFormat("en-IN", { year:"numeric", month:"short", day:"numeric", hour:"numeric", minute:"2-digit", timeZone, timeZoneName:"short" }).format(new Date(value)) : "—";
}

function formatClock(value) {
  if (typeof value !== "string") return "Time unavailable";
  const match = value.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return "Time unavailable";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = Number(match[3] || 0);
  if (hour > 23 || minute > 59 || second > 59) return "Time unavailable";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function WorkUpdateText({ value }) {
  if (!value) return <p className="daily-report-placeholder">Not submitted</p>;
  if (value.length <= 260) return <p className="daily-report-update-text">{value}</p>;
  return <div className="daily-report-long-update"><p className="daily-report-update-preview">{value.slice(0, 260)}…</p><details><summary>View full update</summary><p className="daily-report-update-text">{value}</p></details></div>;
}

const statusClass = status => status === "Submitted" ? "is-submitted" : status === "Window Closed" ? "is-closed" : "is-not-submitted";

export default function DailyWorkReport({ employee, organizationTimeZone = "Asia/Kolkata", workReport: updates, workReportDate, onSubmitMorningUpdate, onSubmitEveningUpdate, onLoadWorkUpdateHistory, onMarkWorkSuggestionRead }) {
  const [morningMessage, setMorningMessage] = useState("");
  const [eveningMessage, setEveningMessage] = useState("");
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [saving, setSaving] = useState("");
  const [morningEdited, setMorningEdited] = useState(false);
  const [eveningEdited, setEveningEdited] = useState(false);
  const [viewedSuggestionIds, setViewedSuggestionIds] = useState(() => new Set());
  const [now, setNow] = useState(() => new Date());
  const [submissionSettings, setSubmissionSettings] = useState(null);
  const [settingsError, setSettingsError] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(() => monthKeyInTimeZone(new Date(), organizationTimeZone));
  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [highlightedYear, setHighlightedYear] = useState("");
  const yearDropdownRef = useRef(null);
  const yearTriggerRef = useRef(null);
  const yearListRef = useRef(null);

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
    setHistoryLoading(true);
    onLoadWorkUpdateHistory().then(items => { if (active) { setHistory(items || []); setHistoryError(""); } })
      .catch(error => { if (active) setHistoryError(error.message || "Previous updates could not be loaded."); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [onLoadWorkUpdateHistory]);

  const reportRecordsByDate = new Map(history.map(item => [item.workDate, item]));
  if (updates && workReportDate) reportRecordsByDate.set(workReportDate, { ...reportRecordsByDate.get(workReportDate), ...updates, workDate: updates.workDate || workReportDate });
  const reportRecords = [...reportRecordsByDate.values()]
    .filter(item => item.workDate?.startsWith(selectedMonth))
    .sort((a, b) => b.workDate.localeCompare(a.workDate));
  const suggestions = reportRecords.flatMap(item => (item.suggestions || []).map(suggestion => ({ ...suggestion, workDate: suggestion.workDate || item.workDate })))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt) || b.workDate.localeCompare(a.workDate));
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
    const result = await (type === "morning" ? onSubmitMorningUpdate : onSubmitEveningUpdate)(message);
    setSaving("");
    if (result?.ok) {
      if (type === "morning") setMorningEdited(false);
      else setEveningEdited(false);
    }
  }

  function section(type, title, description, value, setValue, submittedAt) {
    const label = `${type === "morning" ? "Morning" : "Evening"} update`;
    const submitted = submittedAt || ((type === "morning" ? updates?.morningUpdate : updates?.eveningUpdate) ? updates?.updatedAt : null);
    const savedAt = submittedAt || submitted;
    const windowState = getWorkReportWindow(type, workReportDate, submitted, now, submissionSettings);
    const submissionStatus = workReportDate ? getWorkReportSubmissionStatus(type, workReportDate, submitted, now, submissionSettings) : "Not Submitted";
    const windowPrefix = `${type}Update`;
    const configuredStart = submissionSettings?.[`${windowPrefix}StartTime`];
    const configuredEnd = submissionSettings?.[`${windowPrefix}EndTime`];
    const configuredWindow = submissionSettings?.[`${windowPrefix}Enabled`] && configuredStart && configuredEnd ? `${formatClock(configuredStart)} - ${formatClock(configuredEnd)} IST` : "Disabled or not configured";
    return <section className="daily-update-card portal-card" aria-labelledby={`${type}-update-title`}>
      <header><div className="daily-update-card-heading"><div><span className="portal-eyebrow">{formatDate(workReportDate)}</span><h2 id={`${type}-update-title`}>{title}</h2><p>{description}</p></div></div><div className="daily-update-card-status"><span className={`daily-report-status ${statusClass(submissionStatus)}`}>{submissionStatus}</span>{savedAt && <small>Submitted {formatTimestamp(savedAt, organizationTimeZone)} {organizationTimeZone}</small>}</div></header>
      <div className="daily-update-configured-window"><span><b>Submission window</b><strong>{configuredWindow}</strong></span></div>
      <p className={`daily-update-window${windowState.canSubmit ? " is-open" : ""}`} role="status">{windowState.message}</p>
      <label htmlFor={`${type}-update-message`}>{label}<textarea id={`${type}-update-message`} maxLength={5000} value={value} readOnly={!windowState.canSubmit} onChange={event => { setValue(event.target.value); if (type === "morning") setMorningEdited(true); else setEveningEdited(true); }} placeholder={type === "morning" ? "What are you planning to work on today?" : "What work have you completed today?"} /></label>
      <footer><small>{value.length}/5,000 characters</small><button className="portal-button-primary" type="button" disabled={!windowState.canSubmit || !value.trim() || Boolean(saving)} onClick={() => submitUpdate(type)}>{saving === type ? "Submitting…" : submitted ? "Submitted" : "Submit Update"}</button></footer>
    </section>;
  }

  const [selectedYear, selectedMonthNumber] = selectedMonth.split("-");
  const currentYear = Number(monthKeyInTimeZone(now, organizationTimeZone).slice(0, 4));
  const allReportYears = [...history.map(item => item.workDate?.slice(0, 4)), workReportDate?.slice(0, 4)].filter(Boolean);
  const years = [...new Set([...Array.from({ length: 21 }, (_, index) => String(currentYear - 10 + index)), ...allReportYears, selectedYear])].sort();
  const selectedMonthLabel = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${selectedMonth}-01T12:00:00Z`));
  useEffect(() => {
    if (!yearMenuOpen) return undefined;
    const closeOutside = event => {
      if (!yearDropdownRef.current?.contains(event.target)) setYearMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    yearListRef.current?.focus();
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [yearMenuOpen]);

  useEffect(() => {
    if (!yearMenuOpen || !highlightedYear) return;
    document.getElementById(`daily-report-year-${highlightedYear}`)?.scrollIntoView({ block: "nearest" });
  }, [highlightedYear, yearMenuOpen]);

  function selectYear(year) {
    setSelectedMonth(`${year}-${selectedMonthNumber}`);
    setYearMenuOpen(false);
    yearTriggerRef.current?.focus();
  }

  function handleYearListKeyDown(event) {
    const currentIndex = Math.max(0, years.indexOf(highlightedYear || selectedYear));
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setHighlightedYear(years[Math.min(years.length - 1, Math.max(0, currentIndex + direction))]);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setHighlightedYear(event.key === "Home" ? years[0] : years[years.length - 1]);
    } else if (event.key === "Enter" && highlightedYear) {
      event.preventDefault();
      selectYear(highlightedYear);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setYearMenuOpen(false);
      yearTriggerRef.current?.focus();
    } else if (event.key === "Tab") {
      setYearMenuOpen(false);
    }
  }

  return <main className="staff-daily-work-report">
    <div className="daily-report-page-heading"><header className="portal-page-heading"><div><span className="portal-eyebrow">DAILY UPDATES</span><h1>Daily Work Report</h1><p>Share one short update in the morning and one at the end of your day.</p></div></header><div className="daily-report-period-selectors" aria-label="Daily work report month and year"><label>Month<select aria-label="Report month" value={selectedMonthNumber} onChange={event => setSelectedMonth(`${selectedYear}-${event.target.value}`)}>{Array.from({ length: 12 }, (_, index) => { const value = String(index + 1).padStart(2, "0"); return <option key={value} value={value}>{new Date(Date.UTC(2000, index, 1)).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" })}</option>; })}</select></label><label className="daily-report-year-field">Year<div className="daily-report-year-dropdown" ref={yearDropdownRef}><button ref={yearTriggerRef} className="daily-report-year-trigger" type="button" aria-label="Report year" aria-haspopup="listbox" aria-expanded={yearMenuOpen} aria-controls="daily-report-year-options" onClick={() => { if (!yearMenuOpen) setHighlightedYear(selectedYear); setYearMenuOpen(open => !open); }} onKeyDown={event => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setHighlightedYear(selectedYear); setYearMenuOpen(true); } }}>{selectedYear}<span aria-hidden="true" /></button>{yearMenuOpen && <div ref={yearListRef} className="daily-report-year-options" id="daily-report-year-options" role="listbox" aria-label="Report year options" aria-activedescendant={`daily-report-year-${highlightedYear || selectedYear}`} tabIndex={-1} onKeyDown={handleYearListKeyDown}>{years.map(value => <div id={`daily-report-year-${value}`} className={`daily-report-year-option${value === highlightedYear ? " is-highlighted" : ""}`} key={value} role="option" aria-selected={value === selectedYear} onMouseEnter={() => setHighlightedYear(value)} onClick={() => selectYear(value)}>{value}</div>)}</div>}</div></label></div></div>
    {settingsError && <p className="daily-update-feedback is-error" role="alert">{settingsError}</p>}
    <div className="daily-update-grid">
      {section("morning", "Morning Update", "What are you planning to work on today?", morningMessage, setMorningMessage, updates?.morningSubmittedAt)}
      {section("evening", "Evening Update", "What work have you completed today?", eveningMessage, setEveningMessage, updates?.eveningSubmittedAt)}
    </div>
    <section className="daily-update-suggestions portal-card" aria-labelledby="daily-update-suggestions-title">
      <div className="daily-update-guidance-heading"><div><span className="portal-eyebrow">ADMIN GUIDANCE</span><h2 id="daily-update-suggestions-title">Admin Work Suggestions</h2><p>Work guidance shared with you by your administrators.</p></div></div>
      <div className="daily-update-guidance-content">{suggestions.length ? <div className="daily-update-suggestion-list">{suggestions.map(suggestion => {
        const isNew = !suggestion.readAt && !viewedSuggestionIds.has(suggestion.id);
        return <article className={isNew ? "is-new" : ""} key={suggestion.id}>
          <div className="daily-suggestion-meta"><strong>{suggestion.adminName || "Administrator"}</strong>{isNew && <span>New</span>}</div>
          <p>{suggestion.message}</p>
          <small>For {formatDate(suggestion.workDate)} · Sent {formatTimestamp(suggestion.createdAt, organizationTimeZone)} {organizationTimeZone}</small>
        </article>;
      })}</div> : <p className="daily-update-empty">No admin work suggestions apply to {selectedMonthLabel}.</p>}</div>
    </section>
    <section className="daily-update-history portal-card" id="daily-update-history" aria-labelledby="daily-update-history-title"><header><div className="daily-update-records-heading"><div><span className="portal-eyebrow">YOUR DAILY RECORDS</span><h2 id="daily-update-history-title">Update history · {selectedMonthLabel}</h2><p>{employee?.name || "Your"} morning and evening updates for the selected month.</p></div></div><a className="daily-update-view-records" href="#daily-update-history-content">View Records <span aria-hidden="true">→</span></a></header>
      <div id="daily-update-history-content">
      {historyError && <p className="daily-update-feedback is-error" role="alert">{historyError}</p>}
      {historyLoading && <p className="daily-update-empty" role="status">Loading daily records…</p>}
      {!historyLoading && !historyError && reportRecords.length > 0 && <div className="daily-report-table-wrap"><table className="daily-report-table"><thead><tr><th>Date</th><th>Morning Update</th><th>Evening Update</th><th>Submission Time</th><th>Submission Status</th></tr></thead><tbody>{reportRecords.map(item => {
        const morningStatus = getWorkReportSubmissionStatus("morning", item.workDate, item.morningSubmittedAt, now, submissionSettings);
        const eveningStatus = getWorkReportSubmissionStatus("evening", item.workDate, item.eveningSubmittedAt, now, submissionSettings);
        return <tr key={item.id || item.workDate}><td data-label="Date" className="daily-report-date-cell">{formatDate(item.workDate)}</td><td data-label="Morning Update"><WorkUpdateText value={item.morningUpdate} /></td><td data-label="Evening Update"><WorkUpdateText value={item.eveningUpdate} /></td><td data-label="Submission Time"><div className="daily-report-paired-meta"><span><b>Morning</b>{item.morningSubmittedAt ? formatTime(item.morningSubmittedAt, organizationTimeZone) : "—"}</span><span><b>Evening</b>{item.eveningSubmittedAt ? formatTime(item.eveningSubmittedAt, organizationTimeZone) : "—"}</span></div></td><td data-label="Submission Status"><div className="daily-report-paired-meta daily-report-status-list"><span><b>Morning</b><i className={`daily-report-status ${statusClass(morningStatus)}`}>{morningStatus}</i></span><span><b>Evening</b><i className={`daily-report-status ${statusClass(eveningStatus)}`}>{eveningStatus}</i></span></div></td></tr>;
      })}</tbody></table></div>}
      {!historyLoading && !historyError && reportRecords.length === 0 && <p className="daily-update-empty">No daily work reports were found for {selectedMonthLabel}.</p>}
      </div>
    </section>
  </main>;
}
